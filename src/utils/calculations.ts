import type {
  MonthlySupplierEntry,
  MonthlySupplierReport,
  SheetTotals,
  Supplier,
  WeighingRow,
  WeighingSheet,
} from '../types';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyRow(): WeighingRow {
  return {
    id: createId('row'),
    cardNo: '',
    name: '',
    bagCount: '',
    grossWeight: '',
    bagWeight: '',
    rejectedWeight: '',
    waterWeight: '',
    otherWeight: '',
  };
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function roundWeight(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseNum(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.trim().replace(',', '.');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return 0;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatWeight(value: number, showZero = false): string {
  const rounded = roundWeight(value);
  if (rounded === 0 && !showZero) return '';
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0$/, '');
}

export function formatWeightFixed(value: number): string {
  const rounded = roundWeight(value);
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/0$/, '');
}

export function isRowEmpty(row: WeighingRow): boolean {
  return (
    row.cardNo.trim() === '' &&
    row.name.trim() === '' &&
    row.bagCount.trim() === '' &&
    row.grossWeight.trim() === '' &&
    row.bagWeight.trim() === '' &&
    row.rejectedWeight.trim() === '' &&
    row.waterWeight.trim() === '' &&
    row.otherWeight.trim() === ''
  );
}

export function hasAnyWeight(row: WeighingRow): boolean {
  return (
    row.grossWeight.trim() !== '' ||
    row.bagWeight.trim() !== '' ||
    row.rejectedWeight.trim() !== '' ||
    row.waterWeight.trim() !== '' ||
    row.otherWeight.trim() !== ''
  );
}

export function calculateRowDeductions(row: WeighingRow): number {
  return roundWeight(
    parseNum(row.bagWeight) +
      parseNum(row.rejectedWeight) +
      parseNum(row.waterWeight) +
      parseNum(row.otherWeight),
  );
}

export function calculateRowNetWeight(row: WeighingRow): number {
  const gross = parseNum(row.grossWeight);
  const deductions = calculateRowDeductions(row);
  return roundWeight(gross - deductions);
}

export function calculateSheetTotals(rows: WeighingRow[]): SheetTotals {
  let filledCount = 0;
  let bagCount = 0;
  let grossWeight = 0;
  let bagWeight = 0;
  let rejectedWeight = 0;
  let waterWeight = 0;
  let otherWeight = 0;
  let negativeRowCount = 0;

  for (const row of rows) {
    if (isRowEmpty(row)) continue;
    filledCount += 1;
    bagCount += parseNum(row.bagCount);
    grossWeight += parseNum(row.grossWeight);
    bagWeight += parseNum(row.bagWeight);
    rejectedWeight += parseNum(row.rejectedWeight);
    waterWeight += parseNum(row.waterWeight);
    otherWeight += parseNum(row.otherWeight);

    if (hasAnyWeight(row) && calculateRowNetWeight(row) < 0) {
      negativeRowCount += 1;
    }
  }

  const totalDeductions = roundWeight(bagWeight + rejectedWeight + waterWeight + otherWeight);
  const netWeight = roundWeight(grossWeight - totalDeductions);

  return {
    filledCount,
    bagCount: roundWeight(bagCount),
    grossWeight: roundWeight(grossWeight),
    bagWeight: roundWeight(bagWeight),
    rejectedWeight: roundWeight(rejectedWeight),
    waterWeight: roundWeight(waterWeight),
    otherWeight: roundWeight(otherWeight),
    totalDeductions,
    netWeight,
    negativeRowCount,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportSheetToCsv(sheet: WeighingSheet): void {
  const totals = calculateSheetTotals(sheet.rows);
  const filledRows = sheet.rows.filter((r) => !isRowEmpty(r));

  const lines: string[] = [];
  lines.push(escapeCsvCell(`${sheet.title} - ${sheet.route}`));
  lines.push(`${escapeCsvCell('දිනය')},${escapeCsvCell(sheet.date)}`);
  if (sheet.collectorName.trim()) {
    lines.push(`${escapeCsvCell('රැස්කරන්නා')},${escapeCsvCell(sheet.collectorName)}`);
  }
  if (sheet.vehicleNo.trim()) {
    lines.push(`${escapeCsvCell('වාහන අංකය')},${escapeCsvCell(sheet.vehicleNo)}`);
  }
  lines.push('');

  const headers = [
    'අනු අංකය',
    'කාඩ් අංකය',
    'නම',
    'ගෝනි ගණන',
    'මුළු බර (kg)',
    'ගෝනි බර (kg)',
    'ප්‍රමිතියෙන් තොර (kg)',
    'වතුර (kg)',
    'වෙනත් (kg)',
    'ශුද්ධ බර (kg)',
  ];
  lines.push(headers.map(escapeCsvCell).join(','));

  filledRows.forEach((row, idx) => {
    const net = hasAnyWeight(row) ? formatWeightFixed(calculateRowNetWeight(row)) : '';
    lines.push(
      [
        String(idx + 1),
        row.cardNo,
        row.name,
        row.bagCount,
        row.grossWeight,
        row.bagWeight,
        row.rejectedWeight,
        row.waterWeight,
        row.otherWeight,
        net,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });

  lines.push(
    [
      '',
      '',
      'මුළු එකතුව',
      formatWeightFixed(totals.bagCount),
      formatWeightFixed(totals.grossWeight),
      formatWeightFixed(totals.bagWeight),
      formatWeightFixed(totals.rejectedWeight),
      formatWeightFixed(totals.waterWeight),
      formatWeightFixed(totals.otherWeight),
      formatWeightFixed(totals.netWeight),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  // Add UTF-8 BOM so Microsoft Excel renders Sinhala characters properly
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeRoute = sheet.route.replace(/[/\\?%*:|"<>]/g, '-').trim() || 'sheet';
  a.href = url;
  a.download = `dalu-kirum-${sheet.date}-${safeRoute}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}/${parts[1]}/${parts[2]}`;
}

export function normalizeCardKey(cardNo: string): string {
  return cardNo.trim().toLowerCase();
}

function stripLeadingZeros(key: string): string {
  if (!/^\d+$/.test(key)) return key;
  const stripped = key.replace(/^0+/, '');
  return stripped === '' ? '0' : stripped;
}

export function findSupplierByCardNo(
  suppliers: Supplier[],
  rawCardNo: string,
): Supplier | undefined {
  const key = normalizeCardKey(rawCardNo);
  if (!key) return undefined;
  const exact = suppliers.find((s) => normalizeCardKey(s.cardNo) === key);
  if (exact) return exact;
  if (/^\d+$/.test(key)) {
    const numKey = stripLeadingZeros(key);
    return suppliers.find((s) => {
      const sk = normalizeCardKey(s.cardNo);
      return /^\d+$/.test(sk) && stripLeadingZeros(sk) === numKey;
    });
  }
  return undefined;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPreviousMonthISO(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Returns the oldest YYYY-MM month to keep.
 * With monthsToKeep = 2, keeps current month and previous month,
 * deleting any sheet strictly older than cutoff (2+ months old).
 */
export function getCutoffMonthISO(monthsToKeep = 2, now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() - Math.max(1, monthsToKeep) + 1, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const SINHALA_MONTHS = [
  'ජනවාරි',
  'පෙබරවාරි',
  'මාර්තු',
  'අප්‍රේල්',
  'මැයි',
  'ජූනි',
  'ජූලි',
  'අගෝස්තු',
  'සැප්තැම්බර්',
  'ඔක්තෝබර්',
  'නොවැම්බර්',
  'දෙසැම්බර්',
];

export function formatMonthLabelSi(monthStr: string): string {
  const parts = monthStr.split('-');
  if (parts.length !== 2) return monthStr;
  const year = parts[0];
  const monthIdx = Number.parseInt(parts[1], 10) - 1;
  const monthName = SINHALA_MONTHS[monthIdx];
  if (!monthName) return monthStr;
  return `${year} ${monthName}`;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[1]}/${parts[2]}`;
}

export function buildMonthlyReportsForMonth(
  sheets: WeighingSheet[],
  suppliers: Supplier[],
  monthISO: string,
): MonthlySupplierReport[] {
  const map = new Map<string, MonthlySupplierReport>();

  const ensureReport = (rawCardNo: string, fallbackName: string): MonthlySupplierReport => {
    const cleanCard = rawCardNo.trim();
    const cleanName = fallbackName.trim();
    const saved = findSupplierByCardNo(suppliers, cleanCard);
    const key = cleanCard
      ? saved
        ? `card:${normalizeCardKey(saved.cardNo)}`
        : `card:${/^\d+$/.test(normalizeCardKey(cleanCard)) ? stripLeadingZeros(normalizeCardKey(cleanCard)) : normalizeCardKey(cleanCard)}`
      : `name:${cleanName.toLowerCase()}`;

    const existing = map.get(key);
    if (existing) {
      if (!existing.cardNo && cleanCard) existing.cardNo = cleanCard;
      if (saved?.name) {
        existing.name = saved.name;
      } else if (!existing.name && cleanName) {
        existing.name = cleanName;
      }
      return existing;
    }

    const report: MonthlySupplierReport = {
      cardKey: key,
      cardNo: saved?.cardNo || cleanCard,
      name: saved?.name || cleanName,
      entries: [],
      daysCount: 0,
      bagCount: 0,
      grossWeight: 0,
      bagWeight: 0,
      rejectedWeight: 0,
      waterWeight: 0,
      otherWeight: 0,
      totalDeductions: 0,
      netWeight: 0,
    };
    map.set(key, report);
    return report;
  };

  const monthSheets = sheets
    .filter((s) => s.date.startsWith(monthISO))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  for (const sheet of monthSheets) {
    for (const row of sheet.rows) {
      if (isRowEmpty(row)) continue;
      if (!row.cardNo.trim() && !row.name.trim() && !hasAnyWeight(row)) continue;

      const report = ensureReport(row.cardNo, row.name);
      const bagCount = roundWeight(parseNum(row.bagCount));
      const grossWeight = roundWeight(parseNum(row.grossWeight));
      const bagWeight = roundWeight(parseNum(row.bagWeight));
      const rejectedWeight = roundWeight(parseNum(row.rejectedWeight));
      const waterWeight = roundWeight(parseNum(row.waterWeight));
      const otherWeight = roundWeight(parseNum(row.otherWeight));
      const totalDeductions = roundWeight(bagWeight + rejectedWeight + waterWeight + otherWeight);
      const netWeight = roundWeight(grossWeight - totalDeductions);

      const entry: MonthlySupplierEntry = {
        key: `${sheet.id}_${row.id}`,
        date: sheet.date,
        sheetRoute: sheet.route,
        bagCount,
        grossWeight,
        bagWeight,
        rejectedWeight,
        waterWeight,
        otherWeight,
        totalDeductions,
        netWeight,
      };
      report.entries.push(entry);
    }
  }

  const results: MonthlySupplierReport[] = [];
  for (const report of map.values()) {
    report.entries.sort((a, b) => a.date.localeCompare(b.date));
    const uniqueDates = new Set(report.entries.map((e) => e.date));
    report.daysCount = uniqueDates.size;
    report.bagCount = roundWeight(report.entries.reduce((sum, e) => sum + e.bagCount, 0));
    report.grossWeight = roundWeight(report.entries.reduce((sum, e) => sum + e.grossWeight, 0));
    report.bagWeight = roundWeight(report.entries.reduce((sum, e) => sum + e.bagWeight, 0));
    report.rejectedWeight = roundWeight(
      report.entries.reduce((sum, e) => sum + e.rejectedWeight, 0),
    );
    report.waterWeight = roundWeight(report.entries.reduce((sum, e) => sum + e.waterWeight, 0));
    report.otherWeight = roundWeight(report.entries.reduce((sum, e) => sum + e.otherWeight, 0));
    report.totalDeductions = roundWeight(
      report.bagWeight + report.rejectedWeight + report.waterWeight + report.otherWeight,
    );
    report.netWeight = roundWeight(report.grossWeight - report.totalDeductions);
    results.push(report);
  }

  return results.sort((a, b) => {
    if (a.cardNo && b.cardNo) {
      return a.cardNo.localeCompare(b.cardNo, undefined, { numeric: true });
    }
    if (a.cardNo) return -1;
    if (b.cardNo) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function exportMonthlyReportToCsv(
  report: MonthlySupplierReport,
  monthISO: string,
  title: string,
  route: string,
  ratePerKg = 0,
): void {
  const lines: string[] = [];
  lines.push(escapeCsvCell(`${title} - මාසික දළු වාර්තාව (${route})`));
  lines.push(`${escapeCsvCell('මාසය')},${escapeCsvCell(formatMonthLabelSi(monthISO))}`);
  lines.push(`${escapeCsvCell('කාඩ් අංකය')},${escapeCsvCell(report.cardNo || '-')}`);
  lines.push(`${escapeCsvCell('නම')},${escapeCsvCell(report.name || '-')}`);
  lines.push('');

  lines.push(
    [
      'දිනය',
      'ගෝනි ගණන',
      'මුළු බර (kg)',
      'ගෝනි බර (kg)',
      'ප්‍රමිතියෙන් තොර (kg)',
      'වතුර (kg)',
      'වෙනත් (kg)',
      'ශුද්ධ බර (kg)',
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  for (const e of report.entries) {
    lines.push(
      [
        e.date,
        formatWeightFixed(e.bagCount),
        formatWeightFixed(e.grossWeight),
        formatWeightFixed(e.bagWeight),
        formatWeightFixed(e.rejectedWeight),
        formatWeightFixed(e.waterWeight),
        formatWeightFixed(e.otherWeight),
        formatWeightFixed(e.netWeight),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push(
    [
      `මුළු එකතුව (දින ${report.daysCount})`,
      formatWeightFixed(report.bagCount),
      formatWeightFixed(report.grossWeight),
      formatWeightFixed(report.bagWeight),
      formatWeightFixed(report.rejectedWeight),
      formatWeightFixed(report.waterWeight),
      formatWeightFixed(report.otherWeight),
      formatWeightFixed(report.netWeight),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  if (ratePerKg > 0) {
    const amount = roundWeight(report.netWeight * ratePerKg);
    lines.push('');
    lines.push(`${escapeCsvCell('කිලෝ 1ක මිල (රු.)')},${escapeCsvCell(String(ratePerKg))}`);
    lines.push(`${escapeCsvCell('මුළු වටිනාකම (රු.)')},${escapeCsvCell(amount.toFixed(2))}`);
  }

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeCard = (report.cardNo || report.name || 'supplier').replace(/[/\\?%*:|"<>]/g, '-');
  a.href = url;
  a.download = `monthly-${monthISO}-${safeCard}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildCardHistoryLookup(
  sheets: WeighingSheet[],
  suppliers: Supplier[],
  rawCardQuery: string,
  monthFilter: string, // '' for all months, or 'YYYY-MM'
): MonthlySupplierReport | null {
  const trimmed = rawCardQuery.trim();
  if (!trimmed) return null;

  const queryLower = trimmed.toLowerCase();
  const queryStripped = /^\d+$/.test(queryLower) ? stripLeadingZeros(queryLower) : queryLower;

  const matchedSupplier = findSupplierByCardNo(suppliers, trimmed);
  const canonicalCardKey = matchedSupplier
    ? normalizeCardKey(matchedSupplier.cardNo)
    : queryLower;
  const canonicalStripped = /^\d+$/.test(canonicalCardKey)
    ? stripLeadingZeros(canonicalCardKey)
    : canonicalCardKey;

  const rowMatchesCard = (cardNo: string): boolean => {
    const clean = normalizeCardKey(cardNo);
    if (!clean) return false;
    if (clean === queryLower || clean === canonicalCardKey) return true;
    if (/^\d+$/.test(clean) && (stripLeadingZeros(clean) === queryStripped || stripLeadingZeros(clean) === canonicalStripped)) {
      return true;
    }
    return false;
  };

  const targetSheets = monthFilter
    ? sheets.filter((s) => s.date.startsWith(monthFilter))
    : sheets;

  const entries: MonthlySupplierEntry[] = [];
  let foundCardNo = matchedSupplier?.cardNo ?? '';
  let foundName = matchedSupplier?.name ?? '';

  for (const sheet of targetSheets) {
    for (const row of sheet.rows) {
      if (isRowEmpty(row)) continue;
      if (!rowMatchesCard(row.cardNo)) continue;

      if (!foundCardNo && row.cardNo.trim()) foundCardNo = row.cardNo.trim();
      if (!foundName && row.name.trim()) foundName = row.name.trim();

      const bagCount = roundWeight(parseNum(row.bagCount));
      const grossWeight = roundWeight(parseNum(row.grossWeight));
      const bagWeight = roundWeight(parseNum(row.bagWeight));
      const rejectedWeight = roundWeight(parseNum(row.rejectedWeight));
      const waterWeight = roundWeight(parseNum(row.waterWeight));
      const otherWeight = roundWeight(parseNum(row.otherWeight));
      const totalDeductions = roundWeight(bagWeight + rejectedWeight + waterWeight + otherWeight);
      const netWeight = roundWeight(grossWeight - totalDeductions);

      entries.push({
        key: `${sheet.id}_${row.id}`,
        date: sheet.date,
        sheetRoute: sheet.route,
        bagCount,
        grossWeight,
        bagWeight,
        rejectedWeight,
        waterWeight,
        otherWeight,
        totalDeductions,
        netWeight,
      });
    }
  }

  if (!matchedSupplier && entries.length === 0) {
    return null;
  }

  entries.sort((a, b) => b.date.localeCompare(a.date));
  const uniqueDates = new Set(entries.map((e) => e.date));
  const bagCount = roundWeight(entries.reduce((sum, e) => sum + e.bagCount, 0));
  const grossWeight = roundWeight(entries.reduce((sum, e) => sum + e.grossWeight, 0));
  const bagWeight = roundWeight(entries.reduce((sum, e) => sum + e.bagWeight, 0));
  const rejectedWeight = roundWeight(entries.reduce((sum, e) => sum + e.rejectedWeight, 0));
  const waterWeight = roundWeight(entries.reduce((sum, e) => sum + e.waterWeight, 0));
  const otherWeight = roundWeight(entries.reduce((sum, e) => sum + e.otherWeight, 0));
  const totalDeductions = roundWeight(bagWeight + rejectedWeight + waterWeight + otherWeight);
  const netWeight = roundWeight(grossWeight - totalDeductions);

  return {
    cardKey: `card:${canonicalCardKey}`,
    cardNo: foundCardNo || trimmed,
    name: foundName,
    entries,
    daysCount: uniqueDates.size,
    bagCount,
    grossWeight,
    bagWeight,
    rejectedWeight,
    waterWeight,
    otherWeight,
    totalDeductions,
    netWeight,
  };
}

export function buildMonthlyTeaPacketSummaries(
  entries: import('../types').TeaPacketEntry[],
  suppliers: Supplier[],
  monthISO: string,
): import('../types').MonthlyTeaPacketSummary[] {
  const map = new Map<string, import('../types').MonthlyTeaPacketSummary>();

  const monthEntries = entries
    .filter((e) => (e.date || '').startsWith(monthISO))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  for (const entry of monthEntries) {
    const cleanCard = entry.cardNo.trim();
    const cleanName = entry.name.trim();
    const saved = findSupplierByCardNo(suppliers, cleanCard);
    const key = cleanCard
      ? saved
        ? `card:${normalizeCardKey(saved.cardNo)}`
        : `card:${/^\d+$/.test(normalizeCardKey(cleanCard)) ? stripLeadingZeros(normalizeCardKey(cleanCard)) : normalizeCardKey(cleanCard)}`
      : `name:${cleanName.toLowerCase()}`;

    const existing = map.get(key);
    if (existing) {
      if (saved?.name) existing.name = saved.name;
      else if (!existing.name && cleanName) existing.name = cleanName;
      existing.entries.push(entry);
      existing.totalPackets = roundWeight(existing.totalPackets + entry.packets);
    } else {
      map.set(key, {
        cardKey: key,
        cardNo: saved?.cardNo || cleanCard,
        name: saved?.name || cleanName,
        totalPackets: roundWeight(entry.packets),
        daysCount: 0,
        entries: [entry],
      });
    }
  }

  const results = Array.from(map.values()).map((summary) => {
    const uniqueDates = new Set(summary.entries.map((e) => e.date));
    return { ...summary, daysCount: uniqueDates.size };
  });

  return results.sort((a, b) => {
    if (a.cardNo && b.cardNo) {
      return a.cardNo.localeCompare(b.cardNo, undefined, { numeric: true });
    }
    if (a.cardNo) return -1;
    if (b.cardNo) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function exportTeaPacketsMonthlyCsv(
  entries: import('../types').TeaPacketEntry[],
  summaries: import('../types').MonthlyTeaPacketSummary[],
  monthISO: string,
  title: string,
  route: string,
  pricePerPacket = 0,
): void {
  const lines: string[] = [];
  lines.push(escapeCsvCell(`${title} - තේ කොල පැකට් මාසික වාර්තාව (${route})`));
  lines.push(`${escapeCsvCell('මාසය')},${escapeCsvCell(formatMonthLabelSi(monthISO))}`);
  lines.push('');

  lines.push(
    [
      'කාඩ් අංකය',
      'නම',
      'ගත් දින ගණන',
      'මුළු පැකට් ගණන',
      ...(pricePerPacket > 0 ? ['වටිනාකම (රු.)'] : []),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  let totalPackets = 0;
  for (const s of summaries) {
    totalPackets = roundWeight(totalPackets + s.totalPackets);
    const amount = roundWeight(s.totalPackets * pricePerPacket);
    lines.push(
      [
        s.cardNo || '-',
        s.name || '-',
        String(s.daysCount),
        formatWeightFixed(s.totalPackets),
        ...(pricePerPacket > 0 ? [amount.toFixed(2)] : []),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  lines.push(
    [
      '',
      'මුළු එකතුව',
      '',
      formatWeightFixed(totalPackets),
      ...(pricePerPacket > 0 ? [roundWeight(totalPackets * pricePerPacket).toFixed(2)] : []),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  lines.push('');
  lines.push(escapeCsvCell('දිනපතා සවිස්තර ලැයිස්තුව'));
  lines.push(['දිනය', 'කාඩ් අංකය', 'නම', 'පැකට් ගණන', 'සටහන'].map(escapeCsvCell).join(','));

  const sortedEntries = entries
    .filter((e) => (e.date || '').startsWith(monthISO))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  for (const e of sortedEntries) {
    lines.push(
      [e.date, e.cardNo, e.name, formatWeightFixed(e.packets), e.note ?? '']
        .map(escapeCsvCell)
        .join(','),
    );
  }

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tea-packets-${monthISO}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
