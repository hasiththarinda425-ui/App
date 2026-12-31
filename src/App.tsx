import { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  ImageDown,
  Plus,
  Search,
  Settings,
  Table2,
  ClipboardPlus,
  Check,
} from 'lucide-react';
import { Header } from './components/Header';
import { WeighingSheetTable } from './components/WeighingSheetTable';
import { QuickEntryForm } from './components/QuickEntryForm';
import { PrintSheet } from './components/PrintSheet';
import { MonthlyReportView } from './components/MonthlyReportView';
import { MonthlyPrintSheet } from './components/MonthlyPrintSheet';
import { TeaPacketsView } from './components/TeaPacketsView';
import { TeaPacketsPrintSheet } from './components/TeaPacketsPrintSheet';
import { CardLookupView } from './components/CardLookupView';
import { ArchiveView } from './components/ArchiveView';
import { SuppliersView } from './components/SuppliersView';
import { SettingsModal } from './components/SettingsModal';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ImagePreviewModal } from './components/ImagePreviewModal';
import type {
  ActiveTab,
  AppSettings,
  PrintMode,
  SheetViewMode,
  Supplier,
  TeaPacketEntry,
  WeighingRow,
  WeighingSheet,
} from './types';
import {
  buildMonthlyReportsForMonth,
  buildMonthlyTeaPacketSummaries,
  calculateSheetTotals,
  createEmptyRow,
  createId,
  exportSheetToCsv,
  findSupplierByCardNo,
  formatWeightFixed,
  getCurrentMonthISO,
  getTodayISO,
  isRowEmpty,
  normalizeCardKey,
  parseNum,
  roundWeight,
} from './utils/calculations';
import {
  createNewSheet,
  exportBackupJson,
  loadActiveSheetId,
  loadSettings,
  loadSheets,
  loadSuppliers,
  loadTeaPackets,
  pruneAndPrepareSheetsForCurrentMonth,
  pruneTeaPackets,
  saveActiveSheetId,
  saveSettings,
  saveSheets,
  saveSuppliers,
  saveTeaPackets,
  validateBackupPayload,
} from './utils/storage';
import {
  generateSheetImage,
  revokeSheetImageLater,
  type GeneratedSheetImage,
} from './utils/exportImage';

interface BootState {
  settings: AppSettings;
  sheets: WeighingSheet[];
  activeSheetId: string;
  teaPackets: TeaPacketEntry[];
  removedCount: number;
  createdNewMonthSheet: boolean;
}

function initializeAppState(): BootState {
  const settings = loadSettings();
  const rawSheets = loadSheets(settings);
  const preferredActive = loadActiveSheetId(rawSheets);
  const prepared = pruneAndPrepareSheetsForCurrentMonth(rawSheets, settings, preferredActive);
  const prunedTea = pruneTeaPackets(loadTeaPackets());
  return {
    settings,
    sheets: prepared.sheets,
    activeSheetId: prepared.suggestedActiveSheetId,
    teaPackets: prunedTea.entries,
    removedCount: prepared.removedCount + prunedTea.removedCount,
    createdNewMonthSheet: prepared.createdNewMonthSheet,
  };
}

export default function App() {
  const [bootState] = useState<BootState>(() => initializeAppState());
  const [settings, setSettings] = useState<AppSettings>(() => bootState.settings);
  const [sheets, setSheets] = useState<WeighingSheet[]>(() => bootState.sheets);
  const [activeSheetId, setActiveSheetId] = useState<string>(() => bootState.activeSheetId);
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => loadSuppliers());
  const [teaPackets, setTeaPackets] = useState<TeaPacketEntry[]>(() => bootState.teaPackets);
  const [teaSelectedDate, setTeaSelectedDate] = useState<string>(() => getTodayISO());
  const [teaReportMonth, setTeaReportMonth] = useState<string>(() => getCurrentMonthISO());
  const [teaPricePerPacket, setTeaPricePerPacket] = useState<string>('');
  const [quickEntryDate, setQuickEntryDate] = useState<string>(
    () => bootState.sheets.find((s) => s.id === bootState.activeSheetId)?.date || getTodayISO(),
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('sheet');
  const [sheetViewMode, setSheetViewMode] = useState<SheetViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'quick' : 'table',
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [exportingImage, setExportingImage] = useState(false);
  const [previewImage, setPreviewImage] = useState<GeneratedSheetImage | null>(null);

  // Monthly report state
  const [reportMonth, setReportMonth] = useState<string>(() => getCurrentMonthISO());
  const [selectedCardKey, setSelectedCardKey] = useState<string>('');
  const [ratePerKg, setRatePerKg] = useState<string>('');
  const [printMode, setPrintMode] = useState<PrintMode>('daily');

  // Ensure activeSheetId always resolves to an existing sheet
  const activeSheet = useMemo(() => {
    return sheets.find((s) => s.id === activeSheetId) ?? sheets[0];
  }, [sheets, activeSheetId]);

  const totals = useMemo(() => {
    return calculateSheetTotals(activeSheet?.rows ?? []);
  }, [activeSheet]);

  const monthlyReports = useMemo(() => {
    return buildMonthlyReportsForMonth(sheets, suppliers, reportMonth);
  }, [sheets, suppliers, reportMonth]);

  const monthlyTeaSummaries = useMemo(() => {
    return buildMonthlyTeaPacketSummaries(teaPackets, suppliers, teaReportMonth);
  }, [teaPackets, suppliers, teaReportMonth]);

  const selectedMonthlyReport = useMemo(() => {
    return (
      monthlyReports.find((r) => r.cardKey === selectedCardKey) ??
      monthlyReports[0] ??
      null
    );
  }, [monthlyReports, selectedCardKey]);

  // Persist changes to localStorage
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveSheets(sheets);
  }, [sheets]);

  useEffect(() => {
    if (activeSheet?.id) saveActiveSheetId(activeSheet.id);
  }, [activeSheet?.id]);

  useEffect(() => {
    saveSuppliers(suppliers);
  }, [suppliers]);

  useEffect(() => {
    saveTeaPackets(teaPackets);
  }, [teaPackets]);

  // Keep Quick Entry date synced when user opens or edits another sheet
  useEffect(() => {
    if (activeSheet?.date) {
      setQuickEntryDate(activeSheet.date);
    }
  }, [activeSheet?.id, activeSheet?.date]);

  // Notify once on startup if old sheets/records were pruned or a new month started
  useEffect(() => {
    if (bootState.removedCount > 0 && bootState.createdNewMonthSheet) {
      showToast(
        `නව මාසය සඳහා ලේඛණයක් සැදුවා · මාස 2කට වඩා පැරණි සටහන් ${bootState.removedCount} ක් මැකුවා`,
      );
    } else if (bootState.removedCount > 0) {
      showToast(`මාස 2කට වඩා පැරණි සටහන් ${bootState.removedCount} ක් ස්වයංක්‍රීයව ඉවත් කළා`);
    } else if (bootState.createdNewMonthSheet) {
      showToast('නව මාසය සඳහා අලුත් ලේඛණයක් ස්වයංක්‍රීයව සැදුවා');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-check month rollover & 2-month cleanup when returning to an open tab
  useEffect(() => {
    const checkRollover = () => {
      if (document.hidden) return;
      const prepared = pruneAndPrepareSheetsForCurrentMonth(sheets, settings, activeSheetId);
      const prunedTea = pruneTeaPackets(teaPackets);
      const totalRemoved = prepared.removedCount + prunedTea.removedCount;
      if (totalRemoved > 0 || prepared.createdNewMonthSheet) {
        if (prepared.removedCount > 0 || prepared.createdNewMonthSheet) {
          setSheets(prepared.sheets);
        }
        if (prunedTea.removedCount > 0) {
          setTeaPackets(prunedTea.entries);
        }
        if (prepared.createdNewMonthSheet) {
          setActiveSheetId(prepared.suggestedActiveSheetId);
          setReportMonth(getCurrentMonthISO());
          setTeaReportMonth(getCurrentMonthISO());
          setTeaSelectedDate(getTodayISO());
        }
        if (totalRemoved > 0 && prepared.createdNewMonthSheet) {
          showToast(
            `නව මාසය ආරම්භ විය · පැරණි සටහන් ${totalRemoved} ක් ඉවත් කළා`,
          );
        } else if (totalRemoved > 0) {
          showToast(`මාස 2කට වඩා පැරණි සටහන් ${totalRemoved} ක් ඉවත් කළා`);
        } else if (prepared.createdNewMonthSheet) {
          showToast('නව මාසය සඳහා අලුත් ලේඛණයක් සැදුවා');
        }
      }
    };
    document.addEventListener('visibilitychange', checkRollover);
    return () => document.removeEventListener('visibilitychange', checkRollover);
  }, [sheets, teaPackets, settings, activeSheetId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const mutateActiveSheet = (updater: (sheet: WeighingSheet) => WeighingSheet) => {
    if (!activeSheet) return;
    const now = new Date().toISOString();
    setSheets((prev) =>
      prev.map((s) => (s.id === activeSheet.id ? { ...updater(s), updatedAt: now } : s)),
    );
  };

  const handleUpdateSheetMeta = (
    patch: Partial<
      Pick<WeighingSheet, 'title' | 'route' | 'date' | 'collectorName' | 'vehicleNo' | 'notes'>
    >,
  ) => {
    mutateActiveSheet((s) => ({ ...s, ...patch }));
  };

  const handleUpdateRowCell = (
    rowId: string,
    field: keyof Omit<WeighingRow, 'id'>,
    value: string,
  ) => {
    mutateActiveSheet((s) => ({
      ...s,
      rows: s.rows.map((row) => {
        if (row.id !== rowId) return row;
        const next: WeighingRow = { ...row, [field]: value };

        // Auto-fill supplier name reliably whenever cardNo changes
        if (field === 'cardNo') {
          const prevMatch = findSupplierByCardNo(suppliers, row.cardNo);
          const nextMatch = findSupplierByCardNo(suppliers, value);
          const nameCanBeAutoUpdated =
            !row.name.trim() || (prevMatch && row.name.trim() === prevMatch.name.trim());

          if (nextMatch && nameCanBeAutoUpdated) {
            next.name = nextMatch.name;
          } else if (!nextMatch && prevMatch && row.name.trim() === prevMatch.name.trim()) {
            next.name = '';
          }
        }

        // Auto-calculate bag weight when enabled and bagCount changes
        if (field === 'bagCount' && settings.autoBagWeightEnabled) {
          if (value.trim() === '') {
            next.bagWeight = '';
          } else {
            const bags = parseNum(value);
            next.bagWeight = bags > 0 ? String(roundWeight(bags * settings.weightPerBagKg)) : '';
          }
        }

        return next;
      }),
    }));
  };

  const handleAddRows = (count: number) => {
    mutateActiveSheet((s) => ({
      ...s,
      rows: [...s.rows, ...Array.from({ length: count }, () => createEmptyRow())],
    }));
  };

  const upsertSupplier = (cardNo: string, name: string, route?: string, phone?: string) => {
    const cleanCard = cardNo.trim();
    const cleanName = name.trim();
    if (!cleanCard || !cleanName) return;
    setSuppliers((prev) => {
      const existing = findSupplierByCardNo(prev, cleanCard);
      if (existing) {
        return prev.map((s) =>
          s.id === existing.id
            ? { ...s, cardNo: cleanCard, name: cleanName, route: route ?? s.route, phone: phone ?? s.phone }
            : s,
        );
      }
      return [...prev, { id: createId('sup'), cardNo: cleanCard, name: cleanName, route, phone }];
    });
  };

  const handleQuickEntryDateChange = (nextDate: string) => {
    setQuickEntryDate(nextDate);
    const matching = sheets.find((s) => s.date === nextDate);
    if (matching && matching.id !== activeSheetId) {
      setActiveSheetId(matching.id);
    }
  };

  const handleAddFilledRow = (
    data: Omit<WeighingRow, 'id'>,
    saveNewSupplier: boolean,
    entryDate?: string,
  ) => {
    const targetDate = (entryDate || activeSheet?.date || getTodayISO()).trim();
    const now = new Date().toISOString();
    const nextRow: WeighingRow = { id: createId('row'), ...data };

    const matchingSheet =
      activeSheet?.date === targetDate
        ? activeSheet
        : sheets.find((s) => s.date === targetDate);

    if (matchingSheet) {
      setSheets((prev) =>
        prev.map((s) => {
          if (s.id !== matchingSheet.id) return s;
          const firstEmptyIdx = s.rows.findIndex((r) => isRowEmpty(r));
          if (firstEmptyIdx !== -1) {
            const updatedRows = [...s.rows];
            updatedRows[firstEmptyIdx] = nextRow;
            return { ...s, rows: updatedRows, updatedAt: now };
          }
          return { ...s, rows: [...s.rows, nextRow], updatedAt: now };
        }),
      );
      if (activeSheetId !== matchingSheet.id) {
        setActiveSheetId(matchingSheet.id);
      }
    } else {
      const freshSheet = createNewSheet(settings, targetDate, 12);
      const updatedRows = [...freshSheet.rows];
      updatedRows[0] = nextRow;
      const populatedSheet: WeighingSheet = {
        ...freshSheet,
        route: activeSheet?.route || settings.defaultRoute,
        collectorName: activeSheet?.collectorName || '',
        vehicleNo: activeSheet?.vehicleNo || '',
        rows: updatedRows,
        updatedAt: now,
      };
      setSheets((prev) => [populatedSheet, ...prev]);
      setActiveSheetId(populatedSheet.id);
    }

    if (saveNewSupplier && data.cardNo.trim() && data.name.trim()) {
      upsertSupplier(data.cardNo, data.name, matchingSheet?.route ?? activeSheet?.route);
    }
  };

  const handleClearRow = (rowId: string) => {
    mutateActiveSheet((s) => ({
      ...s,
      rows: s.rows.map((r) => (r.id === rowId ? { ...createEmptyRow(), id: rowId } : r)),
    }));
  };

  const handleDeleteRow = (rowId: string) => {
    mutateActiveSheet((s) => {
      const remaining = s.rows.filter((r) => r.id !== rowId);
      return {
        ...s,
        rows: remaining.length > 0 ? remaining : [createEmptyRow()],
      };
    });
  };

  const handleTrimBlankRows = () => {
    mutateActiveSheet((s) => {
      let lastFilled = -1;
      for (let i = s.rows.length - 1; i >= 0; i--) {
        if (!isRowEmpty(s.rows[i])) {
          lastFilled = i;
          break;
        }
      }
      const keepCount = Math.max(8, lastFilled + 3);
      return { ...s, rows: s.rows.slice(0, keepCount) };
    });
  };

  const handleCreateNewSheet = () => {
    const newSheet = createNewSheet(settings, getTodayISO(), 12);
    setSheets((prev) => [newSheet, ...prev]);
    setActiveSheetId(newSheet.id);
    setSearchQuery('');
    setActiveTab('sheet');
    showToast('නව ලේඛණයක් සාදා ඇත');
  };

  const handleDuplicateSheetNames = (sourceId: string) => {
    const source = sheets.find((s) => s.id === sourceId);
    if (!source) return;
    const now = new Date().toISOString();
    const carriedRows = source.rows
      .filter((r) => r.cardNo.trim() !== '' || r.name.trim() !== '')
      .map((r) => ({
        ...createEmptyRow(),
        cardNo: r.cardNo,
        name: r.name,
      }));
    const minExtra = Math.max(3, 12 - carriedRows.length);
    const allRows = [
      ...carriedRows,
      ...Array.from({ length: minExtra }, () => createEmptyRow()),
    ];
    const copied: WeighingSheet = {
      id: createId('sheet'),
      title: source.title,
      route: source.route,
      date: getTodayISO(),
      collectorName: source.collectorName,
      vehicleNo: source.vehicleNo,
      notes: '',
      rows: allRows,
      createdAt: now,
      updatedAt: now,
    };
    setSheets((prev) => [copied, ...prev]);
    setActiveSheetId(copied.id);
    setActiveTab('sheet');
    showToast(`නම් ${carriedRows.length} ක් සමග නව ලේඛණයක් සාදා ඇත`);
  };

  const handleDeleteSheet = (id: string) => {
    setSheets((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((s) => s.id !== id);
      if (activeSheetId === id && next[0]) {
        setActiveSheetId(next[0].id);
      }
      return next;
    });
    showToast('ලේඛණය ඉවත් කළා');
  };

  const handleExportCsv = () => {
    if (!activeSheet) return;
    exportSheetToCsv(activeSheet);
    showToast('Excel (CSV) ගොනුව බාගත කළා');
  };

  const handleExportImage = async (e?: React.MouseEvent<HTMLButtonElement>) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (!activeSheet || exportingImage) return;
    setExportingImage(true);
    try {
      const generated = await generateSheetImage(activeSheet, totals);
      setPreviewImage((prev) => {
        if (prev?.url) revokeSheetImageLater(prev.url);
        return generated;
      });
    } catch {
      showToast('පින්තූරය සෑදීමට නොහැකි විය. නැවත උත්සාහ කරන්න');
    } finally {
      setExportingImage(false);
    }
  };

  const handleExportBackup = () => {
    exportBackupJson({
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      sheets,
      suppliers,
      teaPackets,
    });
    setBackupMessage('සියලුම දත්ත Backup ගොනුවක් ලෙස බාගත කළා.');
    setTimeout(() => setBackupMessage(''), 3200);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const valid = validateBackupPayload(parsed);
      if (!valid) {
        setBackupMessage('වලංගු Backup ගොනුවක් නොවේ. කරුණාකර නිවැරදි JSON ගොනුවක් තෝරන්න.');
        setTimeout(() => setBackupMessage(''), 4000);
        return;
      }
      setSettings(valid.settings);
      const prepared = pruneAndPrepareSheetsForCurrentMonth(valid.sheets, valid.settings);
      setSheets(prepared.sheets);
      setSuppliers(valid.suppliers);
      if (valid.teaPackets) {
        const prunedTea = pruneTeaPackets(valid.teaPackets);
        setTeaPackets(prunedTea.entries);
      }
      setActiveSheetId(prepared.suggestedActiveSheetId);
      const keptNote = `ලේඛණ ${prepared.sheets.length} ක් සාර්ථකව ප්‍රතිසාධනය කළා.`;
      const prunedNote =
        prepared.removedCount > 0
          ? ` (මාස 2කට වඩා පැරණි ලේඛණ ${prepared.removedCount} ක් ඉවත් කරන ලදී.)`
          : '';
      setBackupMessage(keptNote + prunedNote);
      setTimeout(() => setBackupMessage(''), 4500);
    } catch {
      setBackupMessage('ගොනුව කියවීමට නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න.');
      setTimeout(() => setBackupMessage(''), 4000);
    }
  };

  const handleAddTeaPacket = (entry: Omit<TeaPacketEntry, 'id' | 'createdAt'>) => {
    const newEntry: TeaPacketEntry = {
      id: createId('tea'),
      ...entry,
      createdAt: new Date().toISOString(),
    };
    setTeaPackets((prev) => [newEntry, ...prev]);
  };

  const handleDeleteTeaPacket = (id: string) => {
    setTeaPackets((prev) => prev.filter((e) => e.id !== id));
    showToast('සටහන ඉවත් කළා');
  };

  const handleAddSupplier = (cardNo: string, name: string, route?: string, phone?: string) => {
    upsertSupplier(cardNo, name, route, phone);
    showToast('අංකය සහ නම සුරැකුවා');
  };

  const handleUpdateSupplier = (id: string, patch: Partial<Omit<Supplier, 'id'>>) => {
    setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleDeleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSyncSuppliersFromSheets = (): number => {
    let added = 0;
    const nextList = [...suppliers];
    for (const sheet of sheets) {
      for (const row of sheet.rows) {
        const c = row.cardNo.trim();
        const n = row.name.trim();
        if (c && n && !findSupplierByCardNo(nextList, c)) {
          nextList.push({
            id: createId('sup'),
            cardNo: c,
            name: n,
            route: sheet.route,
          });
          added += 1;
        }
      }
    }
    if (added > 0) {
      setSuppliers(nextList);
    }
    return added;
  };

  const triggerPrint = (mode: PrintMode) => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleHeaderPrint = () => {
    if (activeTab === 'tea') {
      if (monthlyTeaSummaries.length > 0) {
        triggerPrint('tea-monthly');
      } else {
        triggerPrint('tea-daily');
      }
      return;
    }
    if (activeTab === 'monthly') {
      if (selectedMonthlyReport) {
        triggerPrint('monthly-single');
      } else {
        showToast('Print කිරීමට මේ මාසයට දළු සටහන් නැත');
      }
      return;
    }
    if (activeTab !== 'sheet') {
      setActiveTab('sheet');
    }
    triggerPrint('daily');
  };

  const handleOpenMonthlyReportForCard = (cardNo: string) => {
    const key = `card:${normalizeCardKey(cardNo)}`;
    setSelectedCardKey(key);
    if (activeSheet?.date && activeSheet.date.length >= 7) {
      setReportMonth(activeSheet.date.slice(0, 7));
    }
    setActiveTab('monthly');
  };

  if (!activeSheet) return null;

  const numericRate = Math.max(0, Number.parseFloat(ratePerKg) || 0);
  const numericTeaPrice = Math.max(0, Number.parseFloat(teaPricePerPacket) || 0);

  return (
    <div className="min-h-screen bg-[#F5F6F4] text-[#17201A]">
      <Header
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setSearchQuery('');
          if (tab === 'monthly') {
            setPrintMode('monthly-single');
          } else if (tab === 'tea') {
            setPrintMode('tea-monthly');
          } else if (tab === 'sheet') {
            setPrintMode('daily');
          }
        }}
        onPrint={handleHeaderPrint}
      />

      {/* Interactive Workspace */}
      <main className="no-print mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-7">
        <PWAInstallButton variant="banner" />
        {activeTab === 'sheet' && (
          <div className="space-y-5">
            {/* Full-width summary strip with clean hairline dividers */}
            <div className="grid grid-cols-2 divide-y divide-[#E2E6E1] overflow-hidden rounded-lg border border-[#D4DAD2] bg-white sm:grid-cols-5 sm:divide-x sm:divide-y-0">
              <div className="px-4 py-3.5">
                <div className="text-xs font-medium text-[#525E55]">සටහන්</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                  {totals.filledCount}
                </div>
              </div>
              <div className="px-4 py-3.5">
                <div className="text-xs font-medium text-[#525E55]">ගෝනි ගණන</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                  {formatWeightFixed(totals.bagCount)}
                </div>
              </div>
              <div className="px-4 py-3.5">
                <div className="text-xs font-medium text-[#525E55]">මුළු බර (kg)</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                  {formatWeightFixed(totals.grossWeight)}
                </div>
              </div>
              <div className="px-4 py-3.5">
                <div className="text-xs font-medium text-[#525E55]">අඩුකිරීම් (kg)</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#525E55] tabular-nums">
                  {formatWeightFixed(totals.totalDeductions)}
                </div>
              </div>
              <div className="col-span-2 bg-[#F2F7F4] px-4 py-3.5 sm:col-span-1">
                <div className="text-xs font-semibold text-[#1E5631]">ශුද්ධ බර (kg)</div>
                <div
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    totals.netWeight < 0 ? 'text-[#8A5200]' : 'text-[#143B21]'
                  }`}
                >
                  {formatWeightFixed(totals.netWeight)}
                </div>
              </div>
            </div>

            {/* Workspace Toolbar */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                {/* Segmented view switch */}
                <div className="inline-flex rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSheetViewMode('table')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      sheetViewMode === 'table'
                        ? 'bg-white text-[#143B21] shadow-xs'
                        : 'text-[#525E55] hover:text-[#17201A]'
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ලේඛණ වගුව
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetViewMode('quick')}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      sheetViewMode === 'quick'
                        ? 'bg-white text-[#143B21] shadow-xs'
                        : 'text-[#525E55] hover:text-[#17201A]'
                    }`}
                  >
                    <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    පහසු ඇතුළත් කිරීම
                  </button>
                </div>

                {sheetViewMode === 'table' && (
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A857C]"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="නම / කාඩ් අංකය..."
                      className="h-8.5 w-44 rounded-md border border-[#CDD4CC] bg-white pl-8 pr-2.5 text-xs text-[#17201A] placeholder:text-[#8E9990] focus:border-[#1E5631] focus:outline-none sm:w-52"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCreateNewSheet}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17201A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  නව ලේඛණයක්
                </button>
                <button
                  type="button"
                  onClick={(e) => handleExportImage(e)}
                  disabled={exportingImage}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E5631]/40 bg-[#F2F7F4] px-3 py-1.5 text-xs font-semibold text-[#143B21] transition-colors hover:bg-[#E4EFE7] disabled:cursor-wait disabled:opacity-60 whitespace-nowrap"
                >
                  <ImageDown className="h-3.5 w-3.5 text-[#1E5631]" aria-hidden="true" />
                  {exportingImage ? 'සාදමින්...' : 'පින්තූරය (PNG)'}
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17201A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#1E5631]" aria-hidden="true" />
                  Excel (CSV)
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
                >
                  <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                  සැකසුම්
                </button>
              </div>
            </div>

            {sheetViewMode === 'table' ? (
              <WeighingSheetTable
                sheet={activeSheet}
                totals={totals}
                suppliers={suppliers}
                settings={settings}
                searchQuery={searchQuery}
                onUpdateSheetMeta={handleUpdateSheetMeta}
                onUpdateRowCell={handleUpdateRowCell}
                onAddRows={handleAddRows}
                onDeleteRow={handleDeleteRow}
                onClearRow={handleClearRow}
                onTrimBlankRows={handleTrimBlankRows}
              />
            ) : (
              <QuickEntryForm
                rows={activeSheet.rows}
                suppliers={suppliers}
                settings={settings}
                selectedDate={quickEntryDate}
                activeSheetDate={activeSheet.date}
                hasSheetForDate={sheets.some((s) => s.date === quickEntryDate)}
                onDateChange={handleQuickEntryDateChange}
                onAddFilledRow={handleAddFilledRow}
                onDeleteRow={handleDeleteRow}
                onJumpToTable={() => setSheetViewMode('table')}
              />
            )}
          </div>
        )}

        {activeTab === 'tea' && (
          <TeaPacketsView
            entries={teaPackets}
            suppliers={suppliers}
            settings={settings}
            reportMonth={teaReportMonth}
            onMonthChange={setTeaReportMonth}
            pricePerPacket={teaPricePerPacket}
            onPriceChange={setTeaPricePerPacket}
            onAddEntry={handleAddTeaPacket}
            onDeleteEntry={handleDeleteTeaPacket}
            onTriggerPrint={(mode) => triggerPrint(mode)}
            selectedDate={teaSelectedDate}
            onSelectedDateChange={setTeaSelectedDate}
          />
        )}

        {activeTab === 'lookup' && (
          <CardLookupView
            sheets={sheets}
            suppliers={suppliers}
            onOpenMonthlyReport={(cardNo, monthISO) => {
              const saved = findSupplierByCardNo(suppliers, cardNo);
              const key = `card:${normalizeCardKey(saved?.cardNo || cardNo)}`;
              setSelectedCardKey(key);
              setReportMonth(monthISO);
              setPrintMode('monthly-single');
              setActiveTab('monthly');
            }}
          />
        )}

        {activeTab === 'monthly' && (
          <MonthlyReportView
            monthISO={reportMonth}
            onMonthChange={(next) => {
              setReportMonth(next);
              setSelectedCardKey('');
            }}
            reports={monthlyReports}
            selectedCardKey={selectedMonthlyReport?.cardKey ?? ''}
            onSelectCardKey={setSelectedCardKey}
            settings={settings}
            ratePerKg={ratePerKg}
            onRateChange={setRatePerKg}
            onTriggerPrint={(mode) => triggerPrint(mode)}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView
            sheets={sheets}
            activeSheetId={activeSheet.id}
            onOpenSheet={(id) => {
              setActiveSheetId(id);
              setPrintMode('daily');
              setActiveTab('sheet');
            }}
            onCreateNewSheet={handleCreateNewSheet}
            onDuplicateSheetNames={handleDuplicateSheetNames}
            onDeleteSheet={handleDeleteSheet}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            backupMessage={backupMessage}
          />
        )}

        {activeTab === 'suppliers' && (
          <SuppliersView
            suppliers={suppliers}
            onAddSupplier={handleAddSupplier}
            onUpdateSupplier={handleUpdateSupplier}
            onDeleteSupplier={handleDeleteSupplier}
            onSyncFromSheets={handleSyncSuppliersFromSheets}
            onOpenMonthlyReportForCard={handleOpenMonthlyReportForCard}
          />
        )}
      </main>

      {/* Dedicated A4 Print Views */}
      {printMode === 'daily' ? (
        <PrintSheet sheet={activeSheet} totals={totals} settings={settings} />
      ) : printMode === 'tea-monthly' || printMode === 'tea-daily' ? (
        <TeaPacketsPrintSheet
          mode={printMode}
          selectedDate={teaSelectedDate}
          monthISO={teaReportMonth}
          settings={settings}
          entries={teaPackets}
          summaries={monthlyTeaSummaries}
          pricePerPacket={numericTeaPrice}
        />
      ) : (
        <MonthlyPrintSheet
          mode={printMode}
          monthISO={reportMonth}
          settings={settings}
          reports={monthlyReports}
          selectedReport={selectedMonthlyReport}
          ratePerKg={numericRate}
        />
      )}

      {/* Settings Dialog */}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onSave={(next) => {
            setSettings(next);
            showToast('සැකසුම් සුරැකුවා');
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* PNG Preview & Safe Download Dialog */}
      {previewImage && (
        <ImagePreviewModal
          image={previewImage}
          onClose={() => {
            revokeSheetImageLater(previewImage.url);
            setPreviewImage(null);
          }}
        />
      )}

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-md border border-[#143B21]/20 bg-[#143B21] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{toast}</span>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
