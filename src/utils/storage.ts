import type {
  AppSettings,
  Supplier,
  TeaPacketEntry,
  WeighingRow,
  WeighingSheet,
} from '../types';
import { DEFAULT_SUPPLIERS } from '../data/defaultSuppliers';
import {
  createEmptyRow,
  createId,
  getCurrentMonthISO,
  getCutoffMonthISO,
  getTodayISO,
} from './calculations';

export const RETENTION_MONTHS = 2;

const SHEETS_KEY = 'dalu_kirum_sheets_v1';
const TEA_PACKETS_KEY = 'dalu_kirum_tea_packets_v1';
const SUPPLIERS_KEY = 'dalu_kirum_suppliers_v1';
const SUPPLIERS_SEED_FLAG = 'dalu_kirum_suppliers_seeded_2026_12_31';
const SETTINGS_KEY = 'dalu_kirum_settings_v1';
const ACTIVE_SHEET_KEY = 'dalu_kirum_active_sheet_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  defaultTitle: 'දළු කිරුම් ලේඛණය',
  defaultRoute: 'ඇහැලකන්ද / ගොමිල',
  autoBagWeightEnabled: false,
  weightPerBagKg: 1,
  printMinRows: 28,
};

export function createNewSheet(
  settings: AppSettings = DEFAULT_SETTINGS,
  date: string = getTodayISO(),
  initialRows = 12,
): WeighingSheet {
  const now = new Date().toISOString();
  const rows: WeighingRow[] = Array.from({ length: initialRows }, () => createEmptyRow());
  return {
    id: createId('sheet'),
    title: settings.defaultTitle || DEFAULT_SETTINGS.defaultTitle,
    route: settings.defaultRoute || DEFAULT_SETTINGS.defaultRoute,
    date,
    collectorName: '',
    vehicleNo: '',
    notes: '',
    rows,
    createdAt: now,
    updatedAt: now,
  };
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadSettings(): AppSettings {
  const saved = safeParseJson<Partial<AppSettings>>(
    localStorage.getItem(SETTINGS_KEY),
    {},
  );
  return {
    defaultTitle:
      typeof saved.defaultTitle === 'string' && saved.defaultTitle.trim()
        ? saved.defaultTitle
        : DEFAULT_SETTINGS.defaultTitle,
    defaultRoute:
      typeof saved.defaultRoute === 'string' && saved.defaultRoute.trim()
        ? saved.defaultRoute
        : DEFAULT_SETTINGS.defaultRoute,
    autoBagWeightEnabled: Boolean(saved.autoBagWeightEnabled),
    weightPerBagKg:
      typeof saved.weightPerBagKg === 'number' &&
      Number.isFinite(saved.weightPerBagKg) &&
      saved.weightPerBagKg >= 0
        ? saved.weightPerBagKg
        : DEFAULT_SETTINGS.weightPerBagKg,
    printMinRows:
      typeof saved.printMinRows === 'number' &&
      Number.isFinite(saved.printMinRows) &&
      saved.printMinRows >= 10 &&
      saved.printMinRows <= 40
        ? Math.round(saved.printMinRows)
        : DEFAULT_SETTINGS.printMinRows,
  };
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface PrepareSheetsResult {
  sheets: WeighingSheet[];
  removedCount: number;
  createdNewMonthSheet: boolean;
  suggestedActiveSheetId: string;
}

export function pruneAndPrepareSheetsForCurrentMonth(
  sheets: WeighingSheet[],
  settings: AppSettings,
  preferredActiveId?: string,
  now: Date = new Date(),
): PrepareSheetsResult {
  const cutoffMonth = getCutoffMonthISO(RETENTION_MONTHS, now);
  const currentMonth = getCurrentMonthISO();
  const kept = sheets.filter((s) => {
    const sheetMonth = (s.date || '').slice(0, 7);
    // Keep undated sheets safely; remove any dated sheet older than cutoff
    if (!/^\d{4}-\d{2}$/.test(sheetMonth)) return true;
    return sheetMonth >= cutoffMonth;
  });

  const removedCount = sheets.length - kept.length;
  let finalSheets = kept;
  let createdNewMonthSheet = false;

  const hasCurrentMonthSheet = finalSheets.some((s) =>
    (s.date || '').startsWith(currentMonth),
  );

  if (!hasCurrentMonthSheet) {
    const freshSheet = createNewSheet(settings, getTodayISO(), 12);
    finalSheets = [freshSheet, ...finalSheets];
    createdNewMonthSheet = true;
  }

  let suggestedActiveSheetId = finalSheets[0]?.id ?? '';
  if (createdNewMonthSheet) {
    suggestedActiveSheetId = finalSheets[0].id;
  } else if (preferredActiveId && finalSheets.some((s) => s.id === preferredActiveId)) {
    suggestedActiveSheetId = preferredActiveId;
  }

  return {
    sheets: finalSheets,
    removedCount,
    createdNewMonthSheet,
    suggestedActiveSheetId,
  };
}

export function loadSheets(settings: AppSettings): WeighingSheet[] {
  const parsed = safeParseJson<WeighingSheet[]>(localStorage.getItem(SHEETS_KEY), []);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return [createNewSheet(settings)];
  }
  return parsed.filter(
    (s) => s && typeof s.id === 'string' && Array.isArray(s.rows),
  );
}

export function saveSheets(sheets: WeighingSheet[]): void {
  try {
    localStorage.setItem(SHEETS_KEY, JSON.stringify(sheets));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadActiveSheetId(sheets: WeighingSheet[]): string {
  const saved = localStorage.getItem(ACTIVE_SHEET_KEY);
  if (saved && sheets.some((s) => s.id === saved)) {
    return saved;
  }
  return sheets[0]?.id ?? '';
}

export function saveActiveSheetId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_SHEET_KEY, id);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadSuppliers(): Supplier[] {
  const parsed = safeParseJson<Supplier[]>(localStorage.getItem(SUPPLIERS_KEY), []);
  const existing = Array.isArray(parsed)
    ? parsed.filter(
        (s) =>
          s &&
          typeof s.id === 'string' &&
          typeof s.cardNo === 'string' &&
          typeof s.name === 'string',
      )
    : [];

  const alreadySeeded = localStorage.getItem(SUPPLIERS_SEED_FLAG) === 'true';
  if (!alreadySeeded) {
    const existingKeys = new Set(existing.map((s) => s.cardNo.trim().toLowerCase()));
    const merged = [...existing];
    for (const preset of DEFAULT_SUPPLIERS) {
      if (!existingKeys.has(preset.cardNo.trim().toLowerCase())) {
        merged.push({ ...preset });
        existingKeys.add(preset.cardNo.trim().toLowerCase());
      }
    }
    try {
      localStorage.setItem(SUPPLIERS_KEY, JSON.stringify(merged));
      localStorage.setItem(SUPPLIERS_SEED_FLAG, 'true');
    } catch {
      // Ignore storage quota errors cleanly
    }
    return merged;
  }

  return existing;
}

export function saveSuppliers(suppliers: Supplier[]): void {
  try {
    localStorage.setItem(SUPPLIERS_KEY, JSON.stringify(suppliers));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface PruneTeaPacketsResult {
  entries: TeaPacketEntry[];
  removedCount: number;
}

export function pruneTeaPackets(
  entries: TeaPacketEntry[],
  now: Date = new Date(),
): PruneTeaPacketsResult {
  const cutoffMonth = getCutoffMonthISO(RETENTION_MONTHS, now);
  const kept = entries.filter((e) => {
    const m = (e.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(m)) return true;
    return m >= cutoffMonth;
  });
  return {
    entries: kept,
    removedCount: entries.length - kept.length,
  };
}

export function loadTeaPackets(): TeaPacketEntry[] {
  const parsed = safeParseJson<TeaPacketEntry[]>(localStorage.getItem(TEA_PACKETS_KEY), []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(
    (e) =>
      e &&
      typeof e.id === 'string' &&
      typeof e.date === 'string' &&
      typeof e.packets === 'number' &&
      Number.isFinite(e.packets),
  );
}

export function saveTeaPackets(entries: TeaPacketEntry[]): void {
  try {
    localStorage.setItem(TEA_PACKETS_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  settings: AppSettings;
  sheets: WeighingSheet[];
  suppliers: Supplier[];
  teaPackets?: TeaPacketEntry[];
}

export function exportBackupJson(payload: BackupPayload): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dalu-kirum-backup-${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateBackupPayload(raw: unknown): BackupPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sheets)) return null;
  const sheets = obj.sheets.filter(
    (s): s is WeighingSheet =>
      Boolean(s) &&
      typeof s === 'object' &&
      typeof (s as WeighingSheet).id === 'string' &&
      Array.isArray((s as WeighingSheet).rows),
  );
  if (sheets.length === 0) return null;

  const suppliers = Array.isArray(obj.suppliers)
    ? obj.suppliers.filter(
        (s): s is Supplier =>
          Boolean(s) &&
          typeof s === 'object' &&
          typeof (s as Supplier).cardNo === 'string' &&
          typeof (s as Supplier).name === 'string',
      )
    : [];

  const teaPackets = Array.isArray(obj.teaPackets)
    ? obj.teaPackets.filter(
        (e): e is TeaPacketEntry =>
          Boolean(e) &&
          typeof e === 'object' &&
          typeof (e as TeaPacketEntry).id === 'string' &&
          typeof (e as TeaPacketEntry).date === 'string' &&
          typeof (e as TeaPacketEntry).packets === 'number' &&
          Number.isFinite((e as TeaPacketEntry).packets),
      )
    : undefined;

  const rawSettings = (obj.settings ?? {}) as Partial<AppSettings>;
  const settings: AppSettings = {
    defaultTitle:
      typeof rawSettings.defaultTitle === 'string' && rawSettings.defaultTitle.trim()
        ? rawSettings.defaultTitle
        : DEFAULT_SETTINGS.defaultTitle,
    defaultRoute:
      typeof rawSettings.defaultRoute === 'string' && rawSettings.defaultRoute.trim()
        ? rawSettings.defaultRoute
        : DEFAULT_SETTINGS.defaultRoute,
    autoBagWeightEnabled: Boolean(rawSettings.autoBagWeightEnabled),
    weightPerBagKg:
      typeof rawSettings.weightPerBagKg === 'number' && Number.isFinite(rawSettings.weightPerBagKg)
        ? rawSettings.weightPerBagKg
        : DEFAULT_SETTINGS.weightPerBagKg,
    printMinRows:
      typeof rawSettings.printMinRows === 'number' && Number.isFinite(rawSettings.printMinRows)
        ? rawSettings.printMinRows
        : DEFAULT_SETTINGS.printMinRows,
  };

  return {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    settings,
    sheets,
    suppliers,
    teaPackets,
  };
}
