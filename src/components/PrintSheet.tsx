import type { AppSettings, SheetTotals, WeighingRow, WeighingSheet } from '../types';
import {
  calculateRowNetWeight,
  formatDisplayDate,
  formatWeightFixed,
  getTodayISO,
  hasAnyWeight,
  isRowEmpty,
} from '../utils/calculations';

interface PrintSheetProps {
  sheet: WeighingSheet;
  totals: SheetTotals;
  settings: AppSettings;
}

export function PrintSheet({ sheet, totals, settings }: PrintSheetProps) {
  const filledRows = sheet.rows.filter((r) => !isRowEmpty(r));
  const totalRowCount = Math.max(settings.printMinRows, filledRows.length);
  const printRows: (WeighingRow | null)[] = Array.from(
    { length: totalRowCount },
    (_, i) => filledRows[i] ?? null,
  );
  const displayDate = formatDisplayDate(sheet.date || getTodayISO());

  return (
    <div className="print-only print-sheet hidden bg-white text-black">
      {/* Header matching the printed ledger paper with prominent date */}
      <div className="mb-2">
        <h1 className="text-center text-[18px] font-bold tracking-normal text-black">
          {sheet.title} - {sheet.route}
        </h1>
        <div className="mt-1.5 flex items-center justify-between border border-black bg-[#f7f7f7] px-2.5 py-1.5 text-[12px] text-black">
          <div>
            <span className="font-semibold">දිනය:</span>{' '}
            <span className="ml-1 font-mono text-[13px] font-bold tabular-nums">
              {displayDate}
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            {sheet.collectorName.trim() && (
              <span>
                <span className="font-semibold">රැස්කරන්නා:</span> {sheet.collectorName}
              </span>
            )}
            {sheet.vehicleNo.trim() && (
              <span>
                <span className="font-semibold">වාහන අංකය:</span>{' '}
                <span className="font-mono">{sheet.vehicleNo}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <table className="print-table w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#f3f3f3]">
            <th className="w-[6%] border border-black px-1 py-1.5 text-center font-semibold">
              &nbsp;
            </th>
            <th className="w-[9%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              කාඩ්
              <br />
              අංකය
            </th>
            <th className="w-[29%] border border-black px-2 py-1.5 text-left font-semibold">
              නම
            </th>
            <th className="w-[8%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              ගෝනි
              <br />
              ගණන
            </th>
            <th className="w-[9%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              මුළු
              <br />
              බර
            </th>
            <th className="w-[7.5%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              ගෝ
              <br />
              නි
              <br />
              බර
            </th>
            <th className="w-[9%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              ප්‍රමිති
              <br />
              යෙන්
              <br />
              තොර
            </th>
            <th className="w-[7%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              වතුර
            </th>
            <th className="w-[6.5%] border border-black px-1 py-1.5 text-center font-semibold leading-tight">
              වෙන
              <br />
              ත්
            </th>
            <th className="w-[9%] border border-black px-1 py-1.5 text-center font-bold leading-tight">
              ශුද්ධ
              <br />
              බර
            </th>
          </tr>
        </thead>
        <tbody>
          {printRows.map((row, idx) => {
            const showNet = row ? hasAnyWeight(row) : false;
            return (
              <tr key={row?.id ?? `blank-${idx}`} className="h-[24px]">
                <td className="border border-black px-1 text-center font-mono text-[10px]">
                  {row ? idx + 1 : ''}
                </td>
                <td className="border border-black px-1 text-center font-mono tabular-nums">
                  {row?.cardNo ?? ''}
                </td>
                <td className="border border-black px-1.5 text-left">
                  {row?.name ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.bagCount ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.grossWeight ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.bagWeight ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.rejectedWeight ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.waterWeight ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono tabular-nums">
                  {row?.otherWeight ?? ''}
                </td>
                <td className="border border-black px-1 text-right font-mono font-bold tabular-nums">
                  {row && showNet ? formatWeightFixed(calculateRowNetWeight(row)) : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="h-[28px] bg-[#f3f3f3] font-bold">
            <td colSpan={3} className="border border-black px-2 text-right">
              මුළු එකතුව ({totals.filledCount})
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.bagCount > 0 ? formatWeightFixed(totals.bagCount) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.grossWeight > 0 ? formatWeightFixed(totals.grossWeight) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.bagWeight > 0 ? formatWeightFixed(totals.bagWeight) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.rejectedWeight > 0 ? formatWeightFixed(totals.rejectedWeight) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.waterWeight > 0 ? formatWeightFixed(totals.waterWeight) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {totals.otherWeight > 0 ? formatWeightFixed(totals.otherWeight) : ''}
            </td>
            <td className="border border-black px-1 text-right font-mono tabular-nums">
              {filledRows.length > 0 ? formatWeightFixed(totals.netWeight) : ''}
            </td>
          </tr>
        </tfoot>
      </table>

      {sheet.notes.trim() && (
        <p className="mt-2 text-[10.5px] text-black">
          සටහන්: {sheet.notes}
        </p>
      )}

      <div className="mt-8 flex items-end justify-between px-4 text-[11px] text-black">
        <div className="w-48 border-t border-black pt-1 text-center">
          රැස්කරන්නාගේ අත්සන
        </div>
        <div className="w-48 border-t border-black pt-1 text-center">
          පරීක්ෂා කළ අයගේ අත්සන
        </div>
      </div>
    </div>
  );
}
