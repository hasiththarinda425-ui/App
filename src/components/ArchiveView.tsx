import { useRef, useState } from 'react';
import {
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import type { WeighingSheet } from '../types';
import {
  calculateSheetTotals,
  exportSheetToCsv,
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  getCurrentMonthISO,
  getPreviousMonthISO,
} from '../utils/calculations';

interface ArchiveViewProps {
  sheets: WeighingSheet[];
  activeSheetId: string;
  onOpenSheet: (id: string) => void;
  onCreateNewSheet: () => void;
  onDuplicateSheetNames: (id: string) => void;
  onDeleteSheet: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  backupMessage: string;
}

export function ArchiveView({
  sheets,
  activeSheetId,
  onOpenSheet,
  onCreateNewSheet,
  onDuplicateSheetNames,
  onDeleteSheet,
  onExportBackup,
  onImportBackup,
  backupMessage,
}: ArchiveViewProps) {
  const [query, setQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentMonth = getCurrentMonthISO();
  const previousMonth = getPreviousMonthISO();

  const normalized = query.trim().toLowerCase();
  const sortedSheets = [...sheets].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const filtered = sortedSheets.filter((s) => {
    if (monthFilter !== 'all' && !(s.date || '').startsWith(monthFilter)) {
      return false;
    }
    if (!normalized) return true;
    return (
      s.route.toLowerCase().includes(normalized) ||
      s.title.toLowerCase().includes(normalized) ||
      s.date.includes(normalized) ||
      s.collectorName.toLowerCase().includes(normalized)
    );
  });

  const currentMonthCount = sheets.filter((s) => (s.date || '').startsWith(currentMonth)).length;
  const previousMonthCount = sheets.filter((s) => (s.date || '').startsWith(previousMonth)).length;

  const overallNet = filtered.reduce((sum, s) => sum + calculateSheetTotals(s.rows).netWeight, 0);
  const overallEntries = filtered.reduce(
    (sum, s) => sum + calculateSheetTotals(s.rows).filledCount,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17201A]">පැරණි ලේඛණ</h1>
          <p className="mt-1 text-sm text-[#525E55]">
            ලේඛණ {filtered.length}
            <span className="mx-2 text-[#B8C2B7]">·</span>
            මුළු සටහන් {overallEntries}
            <span className="mx-2 text-[#B8C2B7]">·</span>
            සමස්ත ශුද්ධ බර{' '}
            <span className="font-mono font-semibold text-[#143B21] tabular-nums">
              {formatWeightFixed(overallNet)} kg
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-2 text-xs font-semibold text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Backup ගන්න
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-2 text-xs font-semibold text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Backup ප්‍රතිසාධනය
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportBackup(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={onCreateNewSheet}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E5631] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#143B21] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            නව ලේඛණයක්
          </button>
        </div>
      </div>

      {/* Automatic 2-month retention notice */}
      <div className="rounded-md border border-[#DCE4DC] bg-[#F4F7F4] px-4 py-2.5 text-xs text-[#37423A]">
        අලුත් මාසයක් ආරම්භ වූ විට එම මාසයට අලුත් ලේඛණයක් ස්වයංක්‍රීයව සැදේ;{' '}
        <strong>{formatMonthLabelSi(currentMonth)}</strong> සහ{' '}
        <strong>{formatMonthLabelSi(previousMonth)}</strong> පමණක් තබාගෙන{' '}
        <strong>මාස 2කට වඩා පැරණි ලේඛණ ස්වයංක්‍රීයව මැකී යයි</strong> (<strong>අංක සහ නම්</strong> ලැයිස්තුව සුරැකී පවතී).
      </div>

      {backupMessage && (
        <div className="rounded-md border border-[#CFE0D4] bg-[#F2F7F4] px-4 py-2.5 text-sm font-medium text-[#143B21]">
          {backupMessage}
        </div>
      )}

      {/* Search bar & month filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A857C]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="දිනය, ප්‍රදේශය හෝ රැස්කරන්නා අනුව සොයන්න..."
            className="h-10 w-full rounded-md border border-[#CDD4CC] bg-white pl-9 pr-3 text-sm text-[#17201A] placeholder:text-[#8E9990] focus:border-[#1E5631] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
          />
        </div>

        <div className="inline-flex w-fit rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5">
          <button
            type="button"
            onClick={() => setMonthFilter('all')}
            className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              monthFilter === 'all'
                ? 'bg-white text-[#143B21] shadow-xs'
                : 'text-[#525E55] hover:text-[#17201A]'
            }`}
          >
            සියල්ල ({sheets.length})
          </button>
          <button
            type="button"
            onClick={() => setMonthFilter(currentMonth)}
            className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              monthFilter === currentMonth
                ? 'bg-white text-[#143B21] shadow-xs'
                : 'text-[#525E55] hover:text-[#17201A]'
            }`}
          >
            {formatMonthLabelSi(currentMonth)} ({currentMonthCount})
          </button>
          <button
            type="button"
            onClick={() => setMonthFilter(previousMonth)}
            className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              monthFilter === previousMonth
                ? 'bg-white text-[#143B21] shadow-xs'
                : 'text-[#525E55] hover:text-[#17201A]'
            }`}
          >
            {formatMonthLabelSi(previousMonth)} ({previousMonthCount})
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#525E55]">
            මෙම කාල සීමාවට ගැලපෙන ලේඛණ හමු නොවීය.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#D4DAD2] bg-[#EEF2EE] text-left text-xs font-semibold text-[#37423A]">
                  <th className="px-4 py-3">දිනය</th>
                  <th className="px-4 py-3">ලේඛණය සහ ප්‍රදේශය</th>
                  <th className="px-4 py-3 text-right">සටහන්</th>
                  <th className="px-4 py-3 text-right">ගෝනි</th>
                  <th className="px-4 py-3 text-right">මුළු බර (kg)</th>
                  <th className="px-4 py-3 text-right text-[#143B21]">ශුද්ධ බර (kg)</th>
                  <th className="px-4 py-3 text-right">ක්‍රියා</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAE5]">
                {filtered.map((sheet) => {
                  const totals = calculateSheetTotals(sheet.rows);
                  const isActive = sheet.id === activeSheetId;
                  const confirmingDelete = confirmDeleteId === sheet.id;

                  return (
                    <tr
                      key={sheet.id}
                      className={`transition-colors ${
                        isActive ? 'bg-[#F4F8F5]' : 'hover:bg-[#FAFBFA]'
                      }`}
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-medium text-[#37423A] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(sheet.date)}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenSheet(sheet.id)}
                          className="cursor-pointer text-left font-semibold text-[#17201A] hover:text-[#1E5631] hover:underline"
                        >
                          {sheet.title} - {sheet.route}
                        </button>
                        <div className="mt-0.5 text-xs text-[#647067]">
                          {isActive ? 'දැනට විවෘත ලේඛණය' : 'විවෘත කිරීමට ක්ලික් කරන්න'}
                          {sheet.collectorName.trim() && ` · ${sheet.collectorName}`}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#37423A]">
                        {totals.filledCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#37423A]">
                        {formatWeightFixed(totals.bagCount)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#37423A]">
                        {formatWeightFixed(totals.grossWeight)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold tabular-nums text-[#143B21]">
                        {formatWeightFixed(totals.netWeight)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => exportSheetToCsv(sheet)}
                            title="Excel (CSV) ලෙස බාගන්න"
                            aria-label="CSV ලෙස බාගන්න"
                            className="cursor-pointer rounded p-1.5 text-[#525E55] hover:bg-[#EBF0EC] hover:text-[#143B21]"
                          >
                            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateSheetNames(sheet.id)}
                            title="නම් පමණක් ගෙන අලුත් දිනයකට පිටපත් කරන්න"
                            aria-label="නම් පිටපත් කර නව ලේඛණයක්"
                            className="cursor-pointer rounded p-1.5 text-[#525E55] hover:bg-[#EBF0EC] hover:text-[#143B21]"
                          >
                            <Copy className="h-4 w-4" aria-hidden="true" />
                          </button>

                          {sheets.length > 1 && (
                            confirmingDelete ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSheet(sheet.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="cursor-pointer rounded bg-[#B91C1C] px-2 py-1 text-xs font-semibold text-white hover:bg-[#991B1B]"
                                >
                                  මකන්න
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="cursor-pointer rounded border border-[#CDD4CC] px-2 py-1 text-xs font-medium text-[#37423A]"
                                >
                                  එපා
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(sheet.id)}
                                title="ලේඛණය මකන්න"
                                aria-label="ලේඛණය මකන්න"
                                className="cursor-pointer rounded p-1.5 text-[#7A857C] hover:bg-[#FDECEC] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-[#647067]">
        ඉඟිය: දිනපතා එකම සැපයුම්කරුවන්ගේ දළු කිරන විට{' '}
        <span className="font-semibold text-[#37423A]">පිටපත් කරන්න</span> අයිකනය ක්ලික් කිරීමෙන් කාඩ් අංක සහ නම් සියල්ල බර අගයන් හිස්ව නව දිනයකට ලබාගත හැක.
      </p>
    </div>
  );
}
