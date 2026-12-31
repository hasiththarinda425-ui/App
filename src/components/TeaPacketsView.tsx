import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  FileSpreadsheet,
  Search,
  Check,
  Calendar,
} from 'lucide-react';
import type {
  AppSettings,
  MonthlyTeaPacketSummary,
  PrintMode,
  Supplier,
  TeaPacketEntry,
} from '../types';
import {
  buildMonthlyTeaPacketSummaries,
  exportTeaPacketsMonthlyCsv,
  findSupplierByCardNo,
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  getTodayISO,
  roundWeight,
} from '../utils/calculations';

interface TeaPacketsViewProps {
  entries: TeaPacketEntry[];
  suppliers: Supplier[];
  settings: AppSettings;
  reportMonth: string;
  onMonthChange: (next: string) => void;
  pricePerPacket: string;
  onPriceChange: (val: string) => void;
  onAddEntry: (entry: Omit<TeaPacketEntry, 'id' | 'createdAt'>) => void;
  onDeleteEntry: (id: string) => void;
  onTriggerPrint: (mode: Extract<PrintMode, 'tea-monthly' | 'tea-daily'>) => void;
  selectedDate: string;
  onSelectedDateChange: (date: string) => void;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TeaPacketsView({
  entries,
  suppliers,
  settings,
  reportMonth,
  onMonthChange,
  pricePerPacket,
  onPriceChange,
  onAddEntry,
  onDeleteEntry,
  onTriggerPrint,
  selectedDate,
  onSelectedDateChange,
}: TeaPacketsViewProps) {
  const [subView, setSubView] = useState<'entry' | 'monthly'>('entry');
  const [cardNo, setCardNo] = useState('');
  const [name, setName] = useState('');
  const [packets, setPackets] = useState('');
  const [note, setNote] = useState('');
  const [autoMatched, setAutoMatched] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addedNotice, setAddedNotice] = useState('');
  const [showAllDatesInEntry, setShowAllDatesInEntry] = useState(false);
  const cardInputRef = useRef<HTMLInputElement | null>(null);

  const numericPrice = Math.max(0, Number.parseFloat(pricePerPacket) || 0);
  const activeMonth = selectedDate.slice(0, 7) || reportMonth;

  const monthlySummaries: MonthlyTeaPacketSummary[] = useMemo(() => {
    return buildMonthlyTeaPacketSummaries(entries, suppliers, reportMonth);
  }, [entries, suppliers, reportMonth]);

  // Calculate cumulative totals for the selected date & month
  const stats = useMemo(() => {
    let dayPackets = 0;
    let upToDatePackets = 0;
    let monthPackets = 0;
    const monthCards = new Set<string>();

    for (const e of entries) {
      const m = (e.date || '').slice(0, 7);
      if (m === activeMonth) {
        monthPackets = roundWeight(monthPackets + e.packets);
        if (e.cardNo.trim()) monthCards.add(e.cardNo.trim().toLowerCase());
        else if (e.name.trim()) monthCards.add(e.name.trim().toLowerCase());

        if (e.date <= selectedDate) {
          upToDatePackets = roundWeight(upToDatePackets + e.packets);
        }
      }
      if (e.date === selectedDate) {
        dayPackets = roundWeight(dayPackets + e.packets);
      }
    }

    return {
      dayPackets,
      upToDatePackets,
      monthPackets,
      monthSupplierCount: monthCards.size,
    };
  }, [entries, selectedDate, activeMonth]);

  // Full list sorted chronologically to compute exact running total up to each entry/date
  const entriesWithRunning = useMemo(() => {
    const scope = showAllDatesInEntry
      ? entries.filter((e) => (e.date || '').startsWith(activeMonth))
      : entries.filter((e) => e.date === selectedDate);

    // Precompute month running total per date
    const monthSorted = entries
      .filter((e) => (e.date || '').startsWith(activeMonth))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

    const runningMap = new Map<string, number>();
    let running = 0;
    for (const e of monthSorted) {
      running = roundWeight(running + e.packets);
      runningMap.set(e.id, running);
    }

    const normalized = searchQuery.trim().toLowerCase();
    return [...scope]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .filter(
        (e) =>
          !normalized ||
          e.cardNo.toLowerCase().includes(normalized) ||
          e.name.toLowerCase().includes(normalized),
      )
      .map((e) => ({
        ...e,
        runningTotal: runningMap.get(e.id) ?? e.packets,
      }));
  }, [entries, selectedDate, activeMonth, showAllDatesInEntry, searchQuery]);

  const totalMonthPacketsForSummary = roundWeight(
    monthlySummaries.reduce((sum, s) => sum + s.totalPackets, 0),
  );

  const handleCardChange = (value: string) => {
    const prevMatch = findSupplierByCardNo(suppliers, cardNo);
    const nextMatch = findSupplierByCardNo(suppliers, value);
    const canReplace = autoMatched || !name.trim() || name === prevMatch?.name;

    setCardNo(value);
    if (nextMatch && canReplace) {
      setName(nextMatch.name);
      setAutoMatched(true);
    } else if (!nextMatch && autoMatched) {
      setName('');
      setAutoMatched(false);
    }
  };

  const handleDateChange = (nextDate: string) => {
    onSelectedDateChange(nextDate);
    if (nextDate.length >= 7) {
      onMonthChange(nextDate.slice(0, 7));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const packetCount = Number.parseFloat(packets);
    if (!Number.isFinite(packetCount) || packetCount <= 0) return;
    if (!cardNo.trim() && !name.trim()) return;

    const cleanDate = selectedDate || getTodayISO();
    const cleanCard = cardNo.trim();
    const matched = findSupplierByCardNo(suppliers, cleanCard);
    const finalName = name.trim() || matched?.name || '';

    onAddEntry({
      date: cleanDate,
      cardNo: matched?.cardNo || cleanCard,
      name: finalName,
      packets: roundWeight(packetCount),
      note: note.trim() || undefined,
    });

    const label = finalName || cleanCard;
    setAddedNotice(`${label} — පැකට් ${formatWeightFixed(packetCount)} ක් එකතු කළා`);
    setCardNo('');
    setName('');
    setPackets('');
    setNote('');
    setAutoMatched(false);
    cardInputRef.current?.focus();
    setTimeout(() => setAddedNotice(''), 2800);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17201A]">තේ කොල පැකට්</h1>
          <p className="mt-1 text-sm text-[#525E55]">
            කාඩ් අංකය, දිනය සහ පැකට් ගණන සටහන් කර ඒ දිනය වෙද්දී මුළු එකතුව හා මාසික A4 වාර්තාව ලබාගන්න
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5">
            <button
              type="button"
              onClick={() => setSubView('entry')}
              className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subView === 'entry'
                  ? 'bg-white text-[#143B21] shadow-xs'
                  : 'text-[#525E55] hover:text-[#17201A]'
              }`}
            >
              සටහන් ඇතුළත් කිරීම
            </button>
            <button
              type="button"
              onClick={() => setSubView('monthly')}
              className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subView === 'monthly'
                  ? 'bg-white text-[#143B21] shadow-xs'
                  : 'text-[#525E55] hover:text-[#17201A]'
              }`}
            >
              මාසික සාරාංශය (A4)
            </button>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E6E1] overflow-hidden rounded-lg border border-[#D4DAD2] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3.5">
          <div className="text-xs font-medium text-[#525E55]">
            {formatDisplayDate(selectedDate)} දින පැකට්
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#17201A] tabular-nums">
            {formatWeightFixed(stats.dayPackets)}
          </div>
        </div>
        <div className="bg-[#F2F7F4] px-4 py-3.5">
          <div className="text-xs font-semibold text-[#1E5631]">
            මෙම දිනය වෙද්දී මුළු එකතුව
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#143B21] tabular-nums">
            {formatWeightFixed(stats.upToDatePackets)}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-xs font-medium text-[#525E55]">
            {formatMonthLabelSi(activeMonth)} මුළු එකතුව
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#17201A] tabular-nums">
            {formatWeightFixed(stats.monthPackets)}
          </div>
        </div>
        <div className="px-4 py-3.5">
          <div className="text-xs font-medium text-[#525E55]">ගත් අය ගණන</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#17201A] tabular-nums">
            {stats.monthSupplierCount}
          </div>
        </div>
      </div>

      {subView === 'entry' ? (
        <div className="space-y-5">
          {/* Entry Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-[#D4DAD2] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(20,59,33,0.04)]"
          >
            <datalist id="tea-supplier-cards">
              {suppliers.map((s) => (
                <option key={s.id} value={s.cardNo}>
                  {s.name}
                </option>
              ))}
            </datalist>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
              <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
                දිනය
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-2.5 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
                කාඩ් අංකය
                <input
                  ref={cardInputRef}
                  type="text"
                  list="tea-supplier-cards"
                  value={cardNo}
                  onChange={(e) => handleCardChange(e.target.value)}
                  placeholder="06563"
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 font-mono text-sm font-bold text-[#143B21] placeholder:font-sans placeholder:font-normal placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
                />
              </label>

              <label className="sm:col-span-4 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
                <span className="flex items-center justify-between gap-2">
                  <span>නම</span>
                  {autoMatched && (
                    <span className="text-[11px] font-semibold text-[#1E5631]">
                      ස්වයංක්‍රීයව පිරුණා
                    </span>
                  )}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setAutoMatched(false);
                    setName(e.target.value);
                  }}
                  placeholder="අංකය ටයිප් කළ විට පිරේ"
                  className={`h-11 rounded-md border px-3 text-sm font-medium text-[#17201A] placeholder:font-normal placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15 ${
                    autoMatched
                      ? 'border-[#1E5631]/50 bg-[#F2F7F4]'
                      : 'border-[#CDD4CC] bg-[#FAFBFA]'
                  }`}
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#143B21]">
                පැකට් ගණන
                <input
                  type="number"
                  inputMode="decimal"
                  min="0.5"
                  step="0.5"
                  value={packets}
                  onChange={(e) => setPackets(e.target.value)}
                  placeholder="1"
                  className="h-11 rounded-md border border-[#1E5631]/40 bg-[#F4F8F5] px-3 text-right font-mono text-base font-bold tabular-nums text-[#143B21] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/20"
                />
              </label>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={(!cardNo.trim() && !name.trim()) || !(Number.parseFloat(packets) > 0)}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#1E5631] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#143B21] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  එක් කරන්න
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="විශේෂ සටහන (අවශ්‍ය නම්, උදා: 250g / 500g)"
                className="h-9 w-full max-w-sm rounded-md border border-[#E2E6E1] bg-[#FAFBFA] px-3 text-xs text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
              />

              {addedNotice && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5631]">
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{addedNotice}</span>
                </div>
              )}
            </div>
          </form>

          {/* Records Toolbar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5">
                <button
                  type="button"
                  onClick={() => setShowAllDatesInEntry(false)}
                  className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    !showAllDatesInEntry
                      ? 'bg-white text-[#143B21] shadow-xs'
                      : 'text-[#525E55] hover:text-[#17201A]'
                  }`}
                >
                  {formatDisplayDate(selectedDate)} පමණි
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllDatesInEntry(true)}
                  className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    showAllDatesInEntry
                      ? 'bg-white text-[#143B21] shadow-xs'
                      : 'text-[#525E55] hover:text-[#17201A]'
                  }`}
                >
                  මේ මාසයේ සියල්ල
                </button>
              </div>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A857C]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="අංකය / නම..."
                  className="h-8.5 w-44 rounded-md border border-[#CDD4CC] bg-white pl-8 pr-2.5 text-xs text-[#17201A] placeholder:text-[#8E9990] focus:border-[#1E5631] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onTriggerPrint('tea-daily')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17201A] hover:bg-[#F5F6F4] whitespace-nowrap w-fit"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDisplayDate(selectedDate)} Print කරන්න
            </button>
          </div>

          {/* Records Table */}
          <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
            {entriesWithRunning.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Calendar className="mx-auto h-6 w-6 text-[#8E9990]" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-[#17201A]">
                  {showAllDatesInEntry
                    ? `${formatMonthLabelSi(activeMonth)} මාසයේ තේ කොල සටහන් නැත`
                    : `${formatDisplayDate(selectedDate)} දින තේ කොල සටහන් නැත`}
                </p>
                <p className="mt-1 text-xs text-[#525E55]">
                  ඉහත පෝරමයෙන් කාඩ් අංකය හා පැකට් ගණන එකතු කරන්න.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#C4CCC3] bg-[#EEF2EE] text-xs font-semibold text-[#1D2820]">
                      <th className="w-12 px-3 py-2.5 text-center">#</th>
                      <th className="w-28 px-3 py-2.5 text-left">දිනය</th>
                      <th className="w-24 px-3 py-2.5 text-center">කාඩ් අංකය</th>
                      <th className="px-3 py-2.5 text-left">නම</th>
                      <th className="w-28 px-3 py-2.5 text-right">පැකට් ගණන</th>
                      <th className="w-32 bg-[#E3EDE6] px-3 py-2.5 text-right font-bold text-[#143B21]">
                        එම අවස්ථාවේ එකතුව
                      </th>
                      <th className="w-16 px-2 py-2.5 text-center">මකන්න</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EAE5]">
                    {entriesWithRunning.map((entry, idx) => (
                      <tr key={entry.id} className="hover:bg-[#F8FAF8]">
                        <td className="px-3 py-2.5 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-medium text-[#37423A] tabular-nums whitespace-nowrap">
                          {formatDisplayDate(entry.date)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-[#1E5631] tabular-nums">
                          {entry.cardNo || '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-[#17201A]">
                            {entry.name || 'නම සඳහන් නැත'}
                          </div>
                          {entry.note && (
                            <div className="text-xs text-[#647067]">{entry.note}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#17201A]">
                          {formatWeightFixed(entry.packets)}
                        </td>
                        <td className="bg-[#F2F7F4] px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#143B21]">
                          {formatWeightFixed(entry.runningTotal)}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            aria-label="සටහන මකන්න"
                            className="cursor-pointer rounded p-1.5 text-[#8A948C] hover:bg-[#FDECEC] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#B8C2B7] bg-[#EBF0EC] font-bold text-[#143B21]">
                      <td colSpan={4} className="px-3 py-3 text-right text-xs">
                        {formatDisplayDate(selectedDate)} වෙද්දී මුළු පැකට් එකතුව
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(showAllDatesInEntry ? stats.monthPackets : stats.dayPackets)}
                      </td>
                      <td className="bg-[#DCE8DF] px-3 py-3 text-right font-mono text-base tabular-nums">
                        {formatWeightFixed(stats.upToDatePackets)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Monthly A4 Summary View */
        <div className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between rounded-lg border border-[#D4DAD2] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
                මාසය තෝරන්න
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => onMonthChange(e.target.value)}
                  className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
                පැකට් 1ක මිල (රු. - අවශ්‍ය නම්)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={pricePerPacket}
                  onChange={(e) => onPriceChange(e.target.value)}
                  placeholder="උදා: 450"
                  className="h-10 w-40 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:font-sans placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={monthlySummaries.length === 0}
                onClick={() =>
                  exportTeaPacketsMonthlyCsv(
                    entries,
                    monthlySummaries,
                    reportMonth,
                    settings.defaultTitle,
                    settings.defaultRoute,
                    numericPrice,
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3.5 py-2 text-xs font-semibold text-[#17201A] hover:bg-[#F5F6F4] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#1E5631]" aria-hidden="true" />
                Excel (CSV)
              </button>
              <button
                type="button"
                disabled={monthlySummaries.length === 0}
                onClick={() => onTriggerPrint('tea-monthly')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143B21] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                මාසික A4 Print කරන්න
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
            {monthlySummaries.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#525E55]">
                {formatMonthLabelSi(reportMonth)} මාසය සඳහා තේ කොල පැකට් සටහන් නැත.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#C4CCC3] bg-[#EEF2EE] text-xs font-semibold text-[#1D2820]">
                      <th className="w-12 px-3 py-3 text-center">#</th>
                      <th className="w-28 px-3 py-3 text-center">කාඩ් අංකය</th>
                      <th className="px-4 py-3 text-left">නම</th>
                      <th className="px-3 py-3 text-left">ගත් දින</th>
                      <th className="w-28 bg-[#E3EDE6] px-4 py-3 text-right font-bold text-[#143B21]">
                        මුළු පැකට්
                      </th>
                      {numericPrice > 0 && (
                        <th className="w-36 px-4 py-3 text-right font-bold text-[#143B21]">
                          වටිනාකම (රු.)
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EAE5]">
                    {monthlySummaries.map((s, idx) => (
                      <tr key={s.cardKey} className="hover:bg-[#F8FAF8]">
                        <td className="px-3 py-3 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 text-center font-mono font-bold text-[#1E5631] tabular-nums">
                          {s.cardNo || '—'}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#17201A]">
                          {s.name || 'නම සඳහන් නැත'}
                        </td>
                        <td className="px-3 py-3 text-xs text-[#525E55]">
                          {s.entries
                            .map((e) => `${formatDisplayDate(e.date).slice(5)} (${formatWeightFixed(e.packets)})`)
                            .join(', ')}
                        </td>
                        <td className="bg-[#F2F7F4] px-4 py-3 text-right font-mono font-bold tabular-nums text-[#143B21]">
                          {formatWeightFixed(s.totalPackets)}
                        </td>
                        {numericPrice > 0 && (
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#143B21]">
                            {formatMoney(roundWeight(s.totalPackets * numericPrice))}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#B8C2B7] bg-[#EBF0EC] font-bold text-[#143B21]">
                      <td colSpan={4} className="px-4 py-3 text-right">
                        මුළු එකතුව ({monthlySummaries.length} දෙනෙක්)
                      </td>
                      <td className="bg-[#DCE8DF] px-4 py-3 text-right font-mono text-base tabular-nums">
                        {formatWeightFixed(totalMonthPacketsForSummary)}
                      </td>
                      {numericPrice > 0 && (
                        <td className="px-4 py-3 text-right font-mono text-base tabular-nums">
                          {formatMoney(roundWeight(totalMonthPacketsForSummary * numericPrice))}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
