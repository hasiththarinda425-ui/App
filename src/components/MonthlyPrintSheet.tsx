import type { AppSettings, MonthlySupplierReport, PrintMode } from '../types';
import {
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  getTodayISO,
  roundWeight,
} from '../utils/calculations';

interface MonthlyPrintSheetProps {
  mode: Extract<PrintMode, 'monthly-single' | 'monthly-all' | 'monthly-summary'>;
  monthISO: string;
  settings: AppSettings;
  reports: MonthlySupplierReport[];
  selectedReport: MonthlySupplierReport | null;
  ratePerKg: number;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function SingleSupplierPrintPage({
  report,
  monthISO,
  settings,
  ratePerKg,
  addBreak,
}: {
  report: MonthlySupplierReport;
  monthISO: string;
  settings: AppSettings;
  ratePerKg: number;
  addBreak: boolean;
}) {
  const totalAmount = ratePerKg > 0 ? roundWeight(report.netWeight * ratePerKg) : 0;
  const printDate = formatDisplayDate(getTodayISO());

  return (
    <div className={`bg-white text-black ${addBreak ? 'print-page-break' : ''}`}>
      <div className="mb-3 border-b-2 border-black pb-2 text-center">
        <h1 className="text-[19px] font-bold text-black">
          {settings.defaultTitle} - මාසික දළු වාර්තාව
        </h1>
        <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-black">
          <span>{settings.defaultRoute}</span>
          <span className="font-semibold">මාසය: {formatMonthLabelSi(monthISO)}</span>
          <span>
            දිනය: <span className="font-mono font-bold tabular-nums">{printDate}</span>
          </span>
        </div>
      </div>

      {/* Supplier identity block */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border border-black bg-[#f7f7f7] px-3.5 py-2.5 text-[12px]">
        <div>
          <span className="font-semibold">කාඩ් අංකය:</span>{' '}
          <span className="ml-1 font-mono text-[14px] font-bold tabular-nums">
            {report.cardNo || '—'}
          </span>
        </div>
        <div className="flex-1 text-center">
          <span className="font-semibold">සැපයුම්කරුගේ නම:</span>{' '}
          <span className="ml-1 text-[14px] font-bold">{report.name || '—'}</span>
        </div>
        <div>
          <span className="font-semibold">දළු දුන් දින:</span>{' '}
          <span className="ml-1 font-mono font-bold tabular-nums">{report.daysCount}</span>
        </div>
      </div>

      {/* Daily breakdown table */}
      <table className="print-table w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#f0f0f0]">
            <th className="w-[7%] border border-black px-1 py-1.5 text-center font-semibold">
              #
            </th>
            <th className="w-[15%] border border-black px-2 py-1.5 text-center font-semibold">
              දිනය
            </th>
            <th className="w-[9%] border border-black px-1 py-1.5 text-center font-semibold">
              ගෝනි
            </th>
            <th className="w-[12%] border border-black px-1.5 py-1.5 text-right font-semibold">
              මුළු බර
            </th>
            <th className="w-[10%] border border-black px-1.5 py-1.5 text-right font-semibold">
              ගෝනි බර
            </th>
            <th className="w-[12%] border border-black px-1.5 py-1.5 text-right font-semibold">
              ප්‍රමිතියෙන් තොර
            </th>
            <th className="w-[9%] border border-black px-1.5 py-1.5 text-right font-semibold">
              වතුර
            </th>
            <th className="w-[9%] border border-black px-1.5 py-1.5 text-right font-semibold">
              වෙනත්
            </th>
            <th className="w-[17%] border border-black px-2 py-1.5 text-right font-bold">
              ශුද්ධ බර (kg)
            </th>
          </tr>
        </thead>
        <tbody>
          {report.entries.map((entry, idx) => (
            <tr key={entry.key} className="h-[24px]">
              <td className="border border-black px-1 text-center font-mono text-[10px]">
                {idx + 1}
              </td>
              <td className="border border-black px-2 text-center font-mono tabular-nums">
                {formatDisplayDate(entry.date)}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.bagCount > 0 ? formatWeightFixed(entry.bagCount) : ''}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.grossWeight > 0 ? formatWeightFixed(entry.grossWeight) : ''}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.bagWeight > 0 ? formatWeightFixed(entry.bagWeight) : ''}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.rejectedWeight > 0 ? formatWeightFixed(entry.rejectedWeight) : ''}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.waterWeight > 0 ? formatWeightFixed(entry.waterWeight) : ''}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {entry.otherWeight > 0 ? formatWeightFixed(entry.otherWeight) : ''}
              </td>
              <td className="border border-black px-2 text-right font-mono font-bold tabular-nums">
                {formatWeightFixed(entry.netWeight)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-[28px] bg-[#efefef] font-bold">
            <td colSpan={2} className="border border-black px-2 text-right">
              මුළු එකතුව ({report.entries.length} වාර)
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.bagCount)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.grossWeight)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.bagWeight)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.rejectedWeight)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.waterWeight)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(report.otherWeight)}
            </td>
            <td className="border border-black px-2 text-right font-mono text-[13px] tabular-nums">
              {formatWeightFixed(report.netWeight)} kg
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Summary & optional value box */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 text-[12px]">
        <div className="border border-black px-3.5 py-2.5">
          <div>
            මුළු බර: <span className="font-mono font-semibold">{formatWeightFixed(report.grossWeight)} kg</span>
          </div>
          <div className="mt-1">
            මුළු අඩුකිරීම්: <span className="font-mono font-semibold">{formatWeightFixed(report.totalDeductions)} kg</span>
          </div>
          <div className="mt-1 border-t border-black pt-1 text-[13px] font-bold">
            මුළු ශුද්ධ බර: <span className="font-mono">{formatWeightFixed(report.netWeight)} kg</span>
          </div>
        </div>

        {ratePerKg > 0 && (
          <div className="border border-black bg-[#f7f7f7] px-3.5 py-2.5 text-right">
            <div>
              කිලෝ 1ක මිල: <span className="font-mono font-semibold">රු. {formatMoney(ratePerKg)}</span>
            </div>
            <div className="mt-1 border-t border-black pt-1 text-[14px] font-bold">
              මුළු වටිනාකම: <span className="font-mono">රු. {formatMoney(totalAmount)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Signatures */}
      <div className="mt-12 flex items-end justify-between px-4 text-[11px] text-black">
        <div className="w-48 border-t border-black pt-1 text-center">
          සැපයුම්කරුගේ අත්සන
        </div>
        <div className="w-48 border-t border-black pt-1 text-center">
          රැස්කරන්නාගේ අත්සන
        </div>
      </div>
    </div>
  );
}

export function MonthlyPrintSheet({
  mode,
  monthISO,
  settings,
  reports,
  selectedReport,
  ratePerKg,
}: MonthlyPrintSheetProps) {
  if (mode === 'monthly-single') {
    if (!selectedReport) return null;
    return (
      <div className="print-only print-sheet hidden bg-white text-black">
        <SingleSupplierPrintPage
          report={selectedReport}
          monthISO={monthISO}
          settings={settings}
          ratePerKg={ratePerKg}
          addBreak={false}
        />
      </div>
    );
  }

  if (mode === 'monthly-all') {
    return (
      <div className="print-only print-sheet hidden bg-white text-black">
        {reports.map((report, idx) => (
          <SingleSupplierPrintPage
            key={report.cardKey}
            report={report}
            monthISO={monthISO}
            settings={settings}
            ratePerKg={ratePerKg}
            addBreak={idx < reports.length - 1}
          />
        ))}
      </div>
    );
  }

  // monthly-summary
  const totalBags = roundWeight(reports.reduce((s, r) => s + r.bagCount, 0));
  const totalGross = roundWeight(reports.reduce((s, r) => s + r.grossWeight, 0));
  const totalDed = roundWeight(reports.reduce((s, r) => s + r.totalDeductions, 0));
  const totalNet = roundWeight(reports.reduce((s, r) => s + r.netWeight, 0));
  const totalAmt = ratePerKg > 0 ? roundWeight(totalNet * ratePerKg) : 0;
  const printDate = formatDisplayDate(getTodayISO());

  return (
    <div className="print-only print-sheet hidden bg-white text-black">
      <div className="mb-3 border-b-2 border-black pb-2 text-center">
        <h1 className="text-[19px] font-bold text-black">
          {settings.defaultTitle} - මාසික සාරාංශය
        </h1>
        <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-black">
          <span>
            {settings.defaultRoute} · සැපයුම්කරුවන් {reports.length}
          </span>
          <span className="font-semibold">මාසය: {formatMonthLabelSi(monthISO)}</span>
          <span>
            දිනය: <span className="font-mono font-bold tabular-nums">{printDate}</span>
          </span>
        </div>
      </div>

      <table className="print-table w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#f0f0f0]">
            <th className="w-[7%] border border-black px-1 py-1.5 text-center font-semibold">#</th>
            <th className="w-[11%] border border-black px-1 py-1.5 text-center font-semibold">කාඩ් අංකය</th>
            <th className="border border-black px-2 py-1.5 text-left font-semibold">නම</th>
            <th className="w-[8%] border border-black px-1 py-1.5 text-right font-semibold">දින</th>
            <th className="w-[8%] border border-black px-1 py-1.5 text-right font-semibold">ගෝනි</th>
            <th className="w-[11%] border border-black px-1.5 py-1.5 text-right font-semibold">මුළු බර</th>
            <th className="w-[11%] border border-black px-1.5 py-1.5 text-right font-semibold">අඩුකිරීම්</th>
            <th className="w-[12%] border border-black px-1.5 py-1.5 text-right font-bold">ශුද්ධ බර (kg)</th>
            {ratePerKg > 0 && (
              <th className="w-[14%] border border-black px-1.5 py-1.5 text-right font-bold">වටිනාකම (රු.)</th>
            )}
          </tr>
        </thead>
        <tbody>
          {reports.map((r, idx) => (
            <tr key={r.cardKey} className="h-[24px]">
              <td className="border border-black px-1 text-center font-mono text-[10px]">{idx + 1}</td>
              <td className="border border-black px-1 text-center font-mono tabular-nums">
                {r.cardNo || '—'}
              </td>
              <td className="border border-black px-2 text-left">{r.name || '—'}</td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {r.daysCount}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {formatWeightFixed(r.bagCount)}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {formatWeightFixed(r.grossWeight)}
              </td>
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {formatWeightFixed(r.totalDeductions)}
              </td>
              <td className="border border-black px-1.5 text-right font-mono font-bold tabular-nums">
                {formatWeightFixed(r.netWeight)}
              </td>
              {ratePerKg > 0 && (
                <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                  {formatMoney(roundWeight(r.netWeight * ratePerKg))}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-[28px] bg-[#efefef] font-bold">
            <td colSpan={4} className="border border-black px-2 text-right">
              මුළු එකතුව
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(totalBags)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(totalGross)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(totalDed)}
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(totalNet)}
            </td>
            {ratePerKg > 0 && (
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {formatMoney(totalAmt)}
              </td>
            )}
          </tr>
        </tfoot>
      </table>

      <div className="mt-12 flex items-end justify-between px-4 text-[11px] text-black">
        <div className="w-48 border-t border-black pt-1 text-center">රැස්කරන්නාගේ අත්සන</div>
        <div className="w-48 border-t border-black pt-1 text-center">පරීක්ෂා කළ අයගේ අත්සන</div>
      </div>
    </div>
  );
}
