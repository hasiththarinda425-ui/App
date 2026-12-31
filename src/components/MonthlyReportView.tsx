import { useState } from 'react';
import { Printer, FileSpreadsheet, Search, Users, FileText } from 'lucide-react';
import type { AppSettings, MonthlySupplierReport, PrintMode } from '../types';
import {
  exportMonthlyReportToCsv,
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  roundWeight,
} from '../utils/calculations';

interface MonthlyReportViewProps {
  monthISO: string;
  onMonthChange: (next: string) => void;
  reports: MonthlySupplierReport[];
  selectedCardKey: string;
  onSelectCardKey: (key: string) => void;
  settings: AppSettings;
  ratePerKg: string;
  onRateChange: (val: string) => void;
  onTriggerPrint: (mode: Exclude<PrintMode, 'daily'>) => void;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function MonthlyReportView({
  monthISO,
  onMonthChange,
  reports,
  selectedCardKey,
  onSelectCardKey,
  settings,
  ratePerKg,
  onRateChange,
  onTriggerPrint,
}: MonthlyReportViewProps) {
  const [subView, setSubView] = useState<'supplier' | 'summary'>('supplier');
  const [searchQuery, setSearchQuery] = useState('');

  const numericRate = Math.max(0, Number.parseFloat(ratePerKg) || 0);
  const selectedReport =
    reports.find((r) => r.cardKey === selectedCardKey) ?? reports[0] ?? null;

  const normalized = searchQuery.trim().toLowerCase();
  const filteredReports = normalized
    ? reports.filter(
        (r) =>
          r.cardNo.toLowerCase().includes(normalized) ||
          r.name.toLowerCase().includes(normalized),
      )
    : reports;

  const monthTotalNet = roundWeight(reports.reduce((s, r) => s + r.netWeight, 0));
  const monthTotalGross = roundWeight(reports.reduce((s, r) => s + r.grossWeight, 0));
  const monthTotalDed = roundWeight(reports.reduce((s, r) => s + r.totalDeductions, 0));
  const monthTotalBags = roundWeight(reports.reduce((s, r) => s + r.bagCount, 0));

  return (
    <div className="space-y-6">
      {/* Page Header & Month / Rate Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17201A]">මාසික දළු වාර්තාව</h1>
          <p className="mt-1 text-sm text-[#525E55]">
            {formatMonthLabelSi(monthISO)}
            <span className="mx-2 text-[#B8C2B7]">·</span>
            සැපයුම්කරුවන් {reports.length}
            <span className="mx-2 text-[#B8C2B7]">·</span>
            සමස්ත ශුද්ධ බර{' '}
            <span className="font-mono font-semibold text-[#143B21] tabular-nums">
              {formatWeightFixed(monthTotalNet)} kg
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            මාසය තෝරන්න
            <input
              type="month"
              value={monthISO}
              onChange={(e) => onMonthChange(e.target.value)}
              className="h-10 rounded-md border border-[#CDD4CC] bg-white px-3 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            කිලෝ 1ක මිල (රු. - අවශ්‍ය නම්)
            <input
              type="number"
              min="0"
              step="0.01"
              value={ratePerKg}
              onChange={(e) => onRateChange(e.target.value)}
              placeholder="උදා: 220"
              className="h-10 w-40 rounded-md border border-[#CDD4CC] bg-white px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:font-sans placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>
        </div>
      </div>

      {/* Mode switch + Print All actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5 w-fit">
          <button
            type="button"
            onClick={() => setSubView('supplier')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'supplier'
                ? 'bg-white text-[#143B21] shadow-xs'
                : 'text-[#525E55] hover:text-[#17201A]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            තනි අයගේ A4 වාර්තාව
          </button>
          <button
            type="button"
            onClick={() => setSubView('summary')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subView === 'summary'
                ? 'bg-white text-[#143B21] shadow-xs'
                : 'text-[#525E55] hover:text-[#17201A]'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            සියලු දෙනාගේ සාරාංශය
          </button>
        </div>

        {reports.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onTriggerPrint('monthly-summary')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-2 text-xs font-semibold text-[#17201A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              සාරාංශය Print
            </button>
            <button
              type="button"
              onClick={() => onTriggerPrint('monthly-all')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E5631] bg-white px-3 py-2 text-xs font-semibold text-[#1E5631] transition-colors hover:bg-[#F2F7F4] whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              සියලු දෙනා Print (පිටුවකට 1)
            </button>
          </div>
        )}
      </div>

      {reports.length === 0 ? (
        <div className="rounded-lg border border-[#D4DAD2] bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#17201A]">
            {formatMonthLabelSi(monthISO)} මාසය සඳහා දළු සටහන් නැත
          </p>
          <p className="mt-1.5 text-sm text-[#525E55]">
            වෙනත් මාසයක් තෝරන්න හෝ <strong>ලේඛණය</strong> පිටුවෙන් දෛනික දත්ත ඇතුළත් කරන්න.
          </p>
        </div>
      ) : subView === 'supplier' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: Supplier selector list */}
          <aside className="lg:col-span-4 overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
            <div className="border-b border-[#E6EAE5] p-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A857C]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="කාඩ් අංකය හෝ නම සොයන්න..."
                  className="h-9 w-full rounded-md border border-[#CDD4CC] bg-[#FAFBFA] pl-8 pr-3 text-xs text-[#17201A] placeholder:text-[#8E9990] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <ul className="max-h-[540px] divide-y divide-[#ECEFEA] overflow-y-auto">
              {filteredReports.length === 0 ? (
                <li className="px-4 py-8 text-center text-xs text-[#647067]">
                  ගැලපෙන සැපයුම්කරුවෙකු හමු නොවීය.
                </li>
              ) : (
                filteredReports.map((r) => {
                  const active = selectedReport?.cardKey === r.cardKey;
                  return (
                    <li key={r.cardKey}>
                      <button
                        type="button"
                        onClick={() => onSelectCardKey(r.cardKey)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                          active
                            ? 'bg-[#EEF5F0] text-[#143B21]'
                            : 'hover:bg-[#FAFBFA] text-[#17201A]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#1E5631] tabular-nums">
                              {r.cardNo ? `#${r.cardNo}` : '—'}
                            </span>
                            <span className="truncate text-sm font-semibold">
                              {r.name || 'නම සඳහන් නැත'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#647067]">
                            දින {r.daysCount} · වාර {r.entries.length}
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#143B21]">
                          {formatWeightFixed(r.netWeight)} kg
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </aside>

          {/* Right: Crisp A4 Preview Card for Selected Supplier */}
          {selectedReport && (
            <section className="lg:col-span-8 overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
              <div className="flex flex-col gap-3 border-b border-[#D4DAD2] bg-[#FAFBFA] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs font-medium text-[#525E55]">
                    {settings.defaultTitle} · {formatMonthLabelSi(monthISO)}
                  </div>
                  <h2 className="mt-0.5 text-xl font-bold text-[#17201A]">
                    {selectedReport.cardNo && (
                      <span className="mr-2 font-mono text-[#1E5631] tabular-nums">
                        [{selectedReport.cardNo}]
                      </span>
                    )}
                    {selectedReport.name || 'නම සඳහන් නැත'}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportMonthlyReportToCsv(
                        selectedReport,
                        monthISO,
                        settings.defaultTitle,
                        settings.defaultRoute,
                        numericRate,
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3 py-2 text-xs font-semibold text-[#17201A] hover:bg-[#F5F6F4] whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#1E5631]" aria-hidden="true" />
                    Excel (CSV)
                  </button>
                  <button
                    type="button"
                    onClick={() => onTriggerPrint('monthly-single')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143B21] whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    මේ A4 කොලය Print කරන්න
                  </button>
                </div>
              </div>

              {/* Quick totals strip */}
              <div className="grid grid-cols-2 divide-y divide-[#E6EAE5] border-b border-[#D4DAD2] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <div className="text-xs text-[#525E55]">දළු දුන් දින</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#17201A] tabular-nums">
                    {selectedReport.daysCount}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-xs text-[#525E55]">මුළු බර (kg)</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#17201A] tabular-nums">
                    {formatWeightFixed(selectedReport.grossWeight)}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="text-xs text-[#525E55]">මුළු අඩුකිරීම් (kg)</div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#525E55] tabular-nums">
                    {formatWeightFixed(selectedReport.totalDeductions)}
                  </div>
                </div>
                <div className="bg-[#F2F7F4] px-4 py-3">
                  <div className="text-xs font-semibold text-[#1E5631]">ශුද්ධ බර (kg)</div>
                  <div className="mt-0.5 font-mono text-xl font-bold text-[#143B21] tabular-nums">
                    {formatWeightFixed(selectedReport.netWeight)}
                  </div>
                </div>
              </div>

              {/* Daily dates & kg table */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#C4CCC3] bg-[#EEF2EE] text-xs font-semibold text-[#1D2820]">
                      <th className="w-10 border-r border-[#D0D7CF] px-2 py-2.5 text-center">#</th>
                      <th className="border-r border-[#D0D7CF] px-3 py-2.5 text-left">දිනය</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">ගෝනි</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">මුළු බර</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">ගෝනි බර</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">ප්‍රමිතියෙන් තොර</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">වතුර</th>
                      <th className="border-r border-[#D0D7CF] px-2.5 py-2.5 text-right">වෙනත්</th>
                      <th className="bg-[#E3EDE6] px-3 py-2.5 text-right font-bold text-[#143B21]">
                        ශුද්ධ බර (kg)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6E1]">
                    {selectedReport.entries.map((entry, idx) => (
                      <tr key={entry.key} className="hover:bg-[#F8FAF8]">
                        <td className="border-r border-[#E2E6E1] px-2 py-2.5 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-3 py-2.5 font-mono text-xs font-medium text-[#17201A] tabular-nums whitespace-nowrap">
                          {formatDisplayDate(entry.date)}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#37423A]">
                          {entry.bagCount > 0 ? formatWeightFixed(entry.bagCount) : '—'}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#17201A]">
                          {entry.grossWeight > 0 ? formatWeightFixed(entry.grossWeight) : '—'}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#525E55]">
                          {entry.bagWeight > 0 ? formatWeightFixed(entry.bagWeight) : '—'}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#525E55]">
                          {entry.rejectedWeight > 0 ? formatWeightFixed(entry.rejectedWeight) : '—'}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#525E55]">
                          {entry.waterWeight > 0 ? formatWeightFixed(entry.waterWeight) : '—'}
                        </td>
                        <td className="border-r border-[#E2E6E1] px-2.5 py-2.5 text-right font-mono tabular-nums text-[#525E55]">
                          {entry.otherWeight > 0 ? formatWeightFixed(entry.otherWeight) : '—'}
                        </td>
                        <td className="bg-[#F2F7F4] px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#143B21]">
                          {formatWeightFixed(entry.netWeight)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#B8C2B7] bg-[#EBF0EC] font-bold text-[#143B21]">
                      <td colSpan={2} className="border-r border-[#C4CCC3] px-3 py-3 text-right text-xs">
                        මුළු එකතුව (දින {selectedReport.daysCount})
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.bagCount)}
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.grossWeight)}
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.bagWeight)}
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.rejectedWeight)}
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.waterWeight)}
                      </td>
                      <td className="border-r border-[#C4CCC3] px-2.5 py-3 text-right font-mono tabular-nums">
                        {formatWeightFixed(selectedReport.otherWeight)}
                      </td>
                      <td className="bg-[#DCE8DF] px-3 py-3 text-right font-mono text-base tabular-nums">
                        {formatWeightFixed(selectedReport.netWeight)} kg
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {numericRate > 0 && (
                <div className="flex items-center justify-between border-t border-[#D4DAD2] bg-[#F7FAF8] px-5 py-3.5 text-sm">
                  <span className="text-[#37423A]">
                    කිලෝ 1ක මිල රු. <span className="font-mono font-semibold">{formatMoney(numericRate)}</span> ×{' '}
                    <span className="font-mono font-semibold">{formatWeightFixed(selectedReport.netWeight)} kg</span>
                  </span>
                  <span className="font-mono text-lg font-bold text-[#143B21] tabular-nums">
                    රු. {formatMoney(roundWeight(selectedReport.netWeight * numericRate))}
                  </span>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        /* Summary table of ALL suppliers for the month */
        <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#C4CCC3] bg-[#EEF2EE] text-xs font-semibold text-[#1D2820]">
                  <th className="w-12 px-3 py-3 text-center">#</th>
                  <th className="w-28 px-3 py-3 text-center">කාඩ් අංකය</th>
                  <th className="px-4 py-3 text-left">සැපයුම්කරුගේ නම</th>
                  <th className="px-3 py-3 text-right">දින</th>
                  <th className="px-3 py-3 text-right">ගෝනි</th>
                  <th className="px-3 py-3 text-right">මුළු බර</th>
                  <th className="px-3 py-3 text-right">අඩුකිරීම්</th>
                  <th className="bg-[#E3EDE6] px-4 py-3 text-right font-bold text-[#143B21]">
                    ශුද්ධ බර (kg)
                  </th>
                  {numericRate > 0 && (
                    <th className="px-4 py-3 text-right font-bold text-[#143B21]">
                      වටිනාකම (රු.)
                    </th>
                  )}
                  <th className="w-28 px-3 py-3 text-right">වාර්තාව</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAE5]">
                {reports.map((r, idx) => (
                  <tr key={r.cardKey} className="hover:bg-[#F8FAF8]">
                    <td className="px-3 py-3 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-[#1E5631] tabular-nums">
                      {r.cardNo || '—'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#17201A]">
                      {r.name || 'නම සඳහන් නැත'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#37423A]">
                      {r.daysCount}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#37423A]">
                      {formatWeightFixed(r.bagCount)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#17201A]">
                      {formatWeightFixed(r.grossWeight)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#525E55]">
                      {formatWeightFixed(r.totalDeductions)}
                    </td>
                    <td className="bg-[#F2F7F4] px-4 py-3 text-right font-mono font-bold tabular-nums text-[#143B21]">
                      {formatWeightFixed(r.netWeight)}
                    </td>
                    {numericRate > 0 && (
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#143B21]">
                        {formatMoney(roundWeight(r.netWeight * numericRate))}
                      </td>
                    )}
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCardKey(r.cardKey);
                          setSubView('supplier');
                        }}
                        className="cursor-pointer text-xs font-semibold text-[#1E5631] hover:underline whitespace-nowrap"
                      >
                        A4 බලන්න
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#B8C2B7] bg-[#EBF0EC] font-bold text-[#143B21]">
                  <td colSpan={4} className="px-4 py-3 text-right">
                    මුළු එකතුව ({reports.length} දෙනෙක්)
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatWeightFixed(monthTotalBags)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatWeightFixed(monthTotalGross)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono tabular-nums">
                    {formatWeightFixed(monthTotalDed)}
                  </td>
                  <td className="bg-[#DCE8DF] px-4 py-3 text-right font-mono text-base tabular-nums">
                    {formatWeightFixed(monthTotalNet)} kg
                  </td>
                  {numericRate > 0 && (
                    <td className="px-4 py-3 text-right font-mono text-base tabular-nums">
                      {formatMoney(roundWeight(monthTotalNet * numericRate))}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
