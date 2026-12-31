import { useMemo, useState } from 'react';
import { Search, Printer, X, Calendar } from 'lucide-react';
import type { MonthlySupplierReport, Supplier, WeighingSheet } from '../types';
import {
  buildCardHistoryLookup,
  findSupplierByCardNo,
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  getCurrentMonthISO,
  isRowEmpty,
} from '../utils/calculations';

interface CardLookupViewProps {
  sheets: WeighingSheet[];
  suppliers: Supplier[];
  onOpenMonthlyReport: (cardNo: string, monthISO: string) => void;
}

export function CardLookupView({
  sheets,
  suppliers,
  onOpenMonthlyReport,
}: CardLookupViewProps) {
  const [cardQuery, setCardQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'month'>('all');
  const [monthISO, setMonthISO] = useState<string>(() => getCurrentMonthISO());

  const activeMonthFilter = filterMode === 'month' ? monthISO : '';

  const result: MonthlySupplierReport | null = useMemo(() => {
    return buildCardHistoryLookup(sheets, suppliers, cardQuery, activeMonthFilter);
  }, [sheets, suppliers, cardQuery, activeMonthFilter]);

  const savedSupplier = useMemo(() => {
    return cardQuery.trim() ? findSupplierByCardNo(suppliers, cardQuery) : undefined;
  }, [suppliers, cardQuery]);

  // Suggestions of card numbers that already have recorded tea weights
  const recentCardsWithData = useMemo(() => {
    const seen = new Set<string>();
    const list: { cardNo: string; name: string }[] = [];
    const sorted = [...sheets].sort((a, b) => b.date.localeCompare(a.date));
    for (const s of sorted) {
      for (const r of s.rows) {
        if (isRowEmpty(r)) continue;
        const c = r.cardNo.trim();
        if (!c) continue;
        const key = c.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const match = findSupplierByCardNo(suppliers, c);
        list.push({ cardNo: match?.cardNo || c, name: match?.name || r.name.trim() });
        if (list.length >= 8) return list;
      }
    }
    return list;
  }, [sheets, suppliers]);

  // Matching supplier suggestions when typing a partial card number or name
  const partialMatches = useMemo(() => {
    const q = cardQuery.trim().toLowerCase();
    if (!q || result) return [];
    return suppliers
      .filter(
        (s) =>
          s.cardNo.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [cardQuery, result, suppliers]);

  const handleOpenPrint = () => {
    if (!result) return;
    const latestMonth =
      filterMode === 'month'
        ? monthISO
        : result.entries[0]?.date.slice(0, 7) || getCurrentMonthISO();
    onOpenMonthlyReport(result.cardNo, latestMonth);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17201A]">අංකයෙන් දළු විස්තර බලන්න</h1>
        <p className="mt-1 text-sm text-[#525E55]">
          කාඩ් අංකය ටයිප් කළ සැණින් දළු දුන් දින, කිලෝ ගණන් සහ මුළු එකතුව මෙහි පෙන්වයි
        </p>
      </div>

      {/* Prominent card-number search panel */}
      <div className="rounded-lg border border-[#D4DAD2] bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label
              htmlFor="lookup-card-input"
              className="block text-xs font-semibold text-[#37423A]"
            >
              කාඩ් අංකය ටයිප් කරන්න (උදා: 06563 හෝ 6563)
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6B776D]"
                aria-hidden="true"
              />
              <input
                id="lookup-card-input"
                type="text"
                autoFocus
                list="lookup-supplier-list"
                value={cardQuery}
                onChange={(e) => setCardQuery(e.target.value)}
                placeholder="කාඩ් අංකය හෝ නම ටයිප් කරන්න..."
                className="h-12 w-full rounded-md border border-[#B8C2B7] bg-[#FAFBFA] pl-11 pr-10 font-mono text-lg font-bold text-[#143B21] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-[#8E9990] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/20"
              />
              {cardQuery && (
                <button
                  type="button"
                  onClick={() => setCardQuery('')}
                  aria-label="මකන්න"
                  className="cursor-pointer absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B776D] hover:bg-[#EEF2EE] hover:text-[#17201A]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <datalist id="lookup-supplier-list">
                {suppliers.map((s) => (
                  <option key={s.id} value={s.cardNo}>
                    {s.name}
                  </option>
                ))}
              </datalist>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#37423A]">කාල සීමාව</span>
              <div className="inline-flex h-12 items-center rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-1">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`h-full cursor-pointer rounded px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filterMode === 'all'
                      ? 'bg-white text-[#143B21] shadow-xs'
                      : 'text-[#525E55] hover:text-[#17201A]'
                  }`}
                >
                  සියලුම දින
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('month')}
                  className={`h-full cursor-pointer rounded px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    filterMode === 'month'
                      ? 'bg-white text-[#143B21] shadow-xs'
                      : 'text-[#525E55] hover:text-[#17201A]'
                  }`}
                >
                  මාසය අනුව
                </button>
              </div>
            </div>

            {filterMode === 'month' && (
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
                මාසය
                <input
                  type="month"
                  value={monthISO}
                  onChange={(e) => setMonthISO(e.target.value)}
                  className="h-12 rounded-md border border-[#CDD4CC] bg-white px-3 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
                />
              </label>
            )}
          </div>
        </div>

        {/* Quick-tap recent active card numbers */}
        {!cardQuery.trim() && recentCardsWithData.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ECEFEA] pt-4">
            <span className="text-xs font-medium text-[#525E55]">මෑතකදී දළු දැමූ අංක:</span>
            {recentCardsWithData.map((item) => (
              <button
                key={item.cardNo}
                type="button"
                onClick={() => setCardQuery(item.cardNo)}
                className="cursor-pointer rounded-md border border-[#D0D7CF] bg-[#F7FAF8] px-2.5 py-1 text-xs font-semibold text-[#143B21] transition-colors hover:border-[#1E5631] hover:bg-[#E7F0EA]"
              >
                <span className="font-mono tabular-nums">{item.cardNo}</span>
                {item.name && <span className="ml-1.5 font-normal text-[#525E55]">{item.name}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results area */}
      {!cardQuery.trim() ? (
        <div className="rounded-lg border border-[#D4DAD2] bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#17201A]">
            කාඩ් අංකය ඉහත කොටුවේ ටයිප් කරන්න
          </p>
          <p className="mt-1.5 text-sm text-[#525E55]">
            උදාහරණයක් ලෙස <span className="font-mono font-semibold">06563</span> හෝ{' '}
            <span className="font-mono font-semibold">6563</span> ටයිප් කළ විට එම අංකයට අදාළ සියලුම දළු කිලෝ ගණන් සහ දින පෙන්වයි.
          </p>
        </div>
      ) : result ? (
        <section className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
          {/* Matched supplier header */}
          <div className="flex flex-col gap-3 border-b border-[#D4DAD2] bg-[#FAFBFA] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#525E55]">
                <span className="font-mono text-sm font-bold text-[#1E5631] tabular-nums">
                  #{result.cardNo}
                </span>
                {savedSupplier?.route && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{savedSupplier.route}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>
                  {filterMode === 'month' ? formatMonthLabelSi(monthISO) : 'සියලුම දින'}
                </span>
              </div>
              <h2 className="mt-0.5 text-xl font-bold text-[#17201A]">
                {result.name || 'නම සඳහන් නැත'}
              </h2>
            </div>

            {result.entries.length > 0 && (
              <button
                type="button"
                onClick={handleOpenPrint}
                className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#143B21] whitespace-nowrap"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                A4 වාර්තාව Print කරන්න
              </button>
            )}
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 divide-y divide-[#E6EAE5] border-b border-[#D4DAD2] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-3.5">
              <div className="text-xs text-[#525E55]">දළු දුන් දින</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                {result.daysCount}
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-xs text-[#525E55]">ගෝනි ගණන</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                {formatWeightFixed(result.bagCount)}
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-xs text-[#525E55]">මුළු බර (kg)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#17201A] tabular-nums">
                {formatWeightFixed(result.grossWeight)}
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-xs text-[#525E55]">අඩුකිරීම් (kg)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#525E55] tabular-nums">
                {formatWeightFixed(result.totalDeductions)}
              </div>
            </div>
            <div className="col-span-2 bg-[#F2F7F4] px-4 py-3.5 sm:col-span-1">
              <div className="text-xs font-semibold text-[#1E5631]">මුළු ශුද්ධ බර (kg)</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#143B21] tabular-nums">
                {formatWeightFixed(result.netWeight)}
              </div>
            </div>
          </div>

          {/* Dates & kg breakdown */}
          {result.entries.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Calendar className="mx-auto h-6 w-6 text-[#8E9990]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#17201A]">
                {filterMode === 'month'
                  ? `${formatMonthLabelSi(monthISO)} මාසයේ මෙම අංකයට දළු සටහන් නැත`
                  : 'මෙම අංකයට තවම දළු සටහන් ඇතුළත් කර නැත'}
              </p>
              {filterMode === 'month' && (
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className="mt-3 cursor-pointer text-xs font-semibold text-[#1E5631] hover:underline"
                >
                  සියලුම දින පරීක්ෂා කරන්න
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#C4CCC3] bg-[#EEF2EE] text-xs font-semibold text-[#1D2820]">
                    <th className="w-12 px-3 py-2.5 text-center">#</th>
                    <th className="px-4 py-2.5 text-left">දළු දුන් දිනය</th>
                    <th className="px-3 py-2.5 text-right">ගෝනි</th>
                    <th className="px-3 py-2.5 text-right">මුළු බර</th>
                    <th className="px-3 py-2.5 text-right">ගෝනි බර</th>
                    <th className="px-3 py-2.5 text-right">ප්‍රමිතියෙන් තොර</th>
                    <th className="px-3 py-2.5 text-right">වතුර</th>
                    <th className="px-3 py-2.5 text-right">වෙනත්</th>
                    <th className="bg-[#E3EDE6] px-4 py-2.5 text-right font-bold text-[#143B21]">
                      ශුද්ධ බර (kg)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6EAE5]">
                  {result.entries.map((entry, idx) => (
                    <tr key={entry.key} className="hover:bg-[#F8FAF8]">
                      <td className="px-3 py-3 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-sm font-semibold text-[#17201A] tabular-nums whitespace-nowrap">
                        {formatDisplayDate(entry.date)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#37423A]">
                        {entry.bagCount > 0 ? formatWeightFixed(entry.bagCount) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#17201A]">
                        {entry.grossWeight > 0 ? formatWeightFixed(entry.grossWeight) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525E55]">
                        {entry.bagWeight > 0 ? formatWeightFixed(entry.bagWeight) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525E55]">
                        {entry.rejectedWeight > 0 ? formatWeightFixed(entry.rejectedWeight) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525E55]">
                        {entry.waterWeight > 0 ? formatWeightFixed(entry.waterWeight) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525E55]">
                        {entry.otherWeight > 0 ? formatWeightFixed(entry.otherWeight) : '—'}
                      </td>
                      <td className="bg-[#F2F7F4] px-4 py-3 text-right font-mono font-bold tabular-nums text-[#143B21]">
                        {formatWeightFixed(entry.netWeight)} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#B8C2B7] bg-[#EBF0EC] font-bold text-[#143B21]">
                    <td colSpan={2} className="px-4 py-3 text-right text-xs">
                      මුළු එකතුව (දින {result.daysCount})
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.bagCount)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.grossWeight)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.bagWeight)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.rejectedWeight)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.waterWeight)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {formatWeightFixed(result.otherWeight)}
                    </td>
                    <td className="bg-[#DCE8DF] px-4 py-3 text-right font-mono text-base tabular-nums">
                      {formatWeightFixed(result.netWeight)} kg
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      ) : partialMatches.length > 0 ? (
        <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
          <div className="border-b border-[#E6EAE5] px-5 py-3 text-xs font-semibold text-[#525E55]">
            ගැලපෙන අංක තෝරන්න ({partialMatches.length})
          </div>
          <ul className="divide-y divide-[#ECEFEA]">
            {partialMatches.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setCardQuery(s.cardNo)}
                  className="flex w-full cursor-pointer items-center justify-between px-5 py-3 text-left hover:bg-[#F4F8F5]"
                >
                  <div>
                    <span className="font-mono font-bold text-[#1E5631] tabular-nums">
                      {s.cardNo}
                    </span>
                    <span className="ml-3 text-sm font-semibold text-[#17201A]">{s.name}</span>
                  </div>
                  <span className="text-xs text-[#525E55]">{s.route || ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-lg border border-[#D4DAD2] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#17201A]">
            "{cardQuery}" අංකයට ගැලපෙන සැපයුම්කරුවෙකු හෝ සටහනක් හමු නොවීය.
          </p>
        </div>
      )}
    </div>
  );
}
