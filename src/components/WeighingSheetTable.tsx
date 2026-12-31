import { useRef } from 'react';
import { Plus, Trash2, AlertTriangle, Eraser } from 'lucide-react';
import type { AppSettings, SheetTotals, Supplier, WeighingRow, WeighingSheet } from '../types';
import {
  calculateRowNetWeight,
  formatWeightFixed,
  hasAnyWeight,
  isRowEmpty,
} from '../utils/calculations';

interface WeighingSheetTableProps {
  sheet: WeighingSheet;
  totals: SheetTotals;
  suppliers: Supplier[];
  settings: AppSettings;
  searchQuery: string;
  onUpdateSheetMeta: (
    patch: Partial<Pick<WeighingSheet, 'title' | 'route' | 'date' | 'collectorName' | 'vehicleNo' | 'notes'>>,
  ) => void;
  onUpdateRowCell: (rowId: string, field: keyof Omit<WeighingRow, 'id'>, value: string) => void;
  onAddRows: (count: number) => void;
  onDeleteRow: (rowId: string) => void;
  onClearRow: (rowId: string) => void;
  onTrimBlankRows: () => void;
}

const COLUMN_ORDER: (keyof Omit<WeighingRow, 'id' | 'manualNetOverride'>)[] = [
  'cardNo',
  'name',
  'bagCount',
  'grossWeight',
  'bagWeight',
  'rejectedWeight',
  'waterWeight',
  'otherWeight',
];

export function WeighingSheetTable({
  sheet,
  totals,
  suppliers,
  settings,
  searchQuery,
  onUpdateSheetMeta,
  onUpdateRowCell,
  onAddRows,
  onDeleteRow,
  onClearRow,
  onTrimBlankRows,
}: WeighingSheetTableProps) {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = normalizedQuery
    ? sheet.rows.filter(
        (r) =>
          r.cardNo.toLowerCase().includes(normalizedQuery) ||
          r.name.toLowerCase().includes(normalizedQuery),
      )
    : sheet.rows;

  const focusCell = (rowIndex: number, colKey: keyof Omit<WeighingRow, 'id' | 'manualNetOverride'>) => {
    const key = `${rowIndex}_${colKey}`;
    const el = inputRefs.current[key];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    colKey: keyof Omit<WeighingRow, 'id' | 'manualNetOverride'>,
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (rowIndex < visibleRows.length - 1) {
        focusCell(rowIndex + 1, colKey);
      } else if (!normalizedQuery) {
        onAddRows(1);
        setTimeout(() => {
          focusCell(rowIndex + 1, 'cardNo');
        }, 30);
      }
    } else if (e.key === 'ArrowDown' && rowIndex < visibleRows.length - 1) {
      e.preventDefault();
      focusCell(rowIndex + 1, colKey);
    } else if (e.key === 'ArrowUp' && rowIndex > 0) {
      e.preventDefault();
      focusCell(rowIndex - 1, colKey);
    }
  };

  const blankTrailingCount = (() => {
    let count = 0;
    for (let i = sheet.rows.length - 1; i >= 0; i--) {
      if (isRowEmpty(sheet.rows[i])) count++;
      else break;
    }
    return count;
  })();

  return (
    <section className="rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
      {/* Editable Sheet Header matching the physical paper ledger */}
      <div className="border-b border-[#D4DAD2] px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
              <input
                type="text"
                value={sheet.title}
                onChange={(e) => onUpdateSheetMeta({ title: e.target.value })}
                aria-label="ලේඛණයේ නම"
                className="w-full sm:w-auto sm:min-w-[230px] rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xl font-bold text-[#17201A] transition-colors hover:border-[#CDD4CC] focus:border-[#1E5631] focus:bg-[#F9FBF9] focus:outline-none sm:text-2xl"
              />
              <span className="hidden text-[#9AA59C] sm:inline" aria-hidden="true">
                -
              </span>
              <input
                type="text"
                value={sheet.route}
                onChange={(e) => onUpdateSheetMeta({ route: e.target.value })}
                aria-label="ප්‍රදේශය හෝ මාර්ගය"
                placeholder="ඇහැලකන්ද / ගොමිල"
                className="w-full sm:w-auto sm:min-w-[220px] rounded border border-transparent bg-transparent px-1.5 py-0.5 text-lg font-semibold text-[#1E5631] transition-colors hover:border-[#CDD4CC] focus:border-[#1E5631] focus:bg-[#F9FBF9] focus:outline-none sm:text-xl"
              />
            </div>
            <p className="mt-1 px-1.5 text-xs text-[#525E55]">
              මාතෘකාව හෝ ප්‍රදේශය වෙනස් කිරීමට එය මත ක්ලික් කර ටයිප් කරන්න
              {settings.autoBagWeightEnabled && (
                <>
                  {' '}
                  · ගෝනියක බර ස්වයංක්‍රීයව ({settings.weightPerBagKg} kg)
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:w-auto">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
              දිනය
              <input
                type="date"
                value={sheet.date}
                onChange={(e) => onUpdateSheetMeta({ date: e.target.value })}
                className="h-9 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-2.5 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
              රැස්කරන්නා
              <input
                type="text"
                value={sheet.collectorName}
                onChange={(e) => onUpdateSheetMeta({ collectorName: e.target.value })}
                placeholder="නම (අවශ්‍ය නම්)"
                className="h-9 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-2.5 text-sm text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
              වාහන අංකය
              <input
                type="text"
                value={sheet.vehicleNo}
                onChange={(e) => onUpdateSheetMeta({ vehicleNo: e.target.value })}
                placeholder="අංකය (අවශ්‍ය නම්)"
                className="h-9 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-2.5 font-mono text-sm text-[#17201A] placeholder:font-sans placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Warning banner when any row has negative net weight */}
      {totals.negativeRowCount > 0 && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-[#EED9A4] bg-[#FDF7E8] px-4 py-2.5 text-xs font-medium text-[#8A5200] sm:px-6 sm:text-sm"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            පේළි {totals.negativeRowCount} ක අඩුකිරීම් මුළු බරට වඩා වැඩි නිසා ශුද්ධ බර සෘණ (-) අගයක් ලෙස පෙන්වයි. කරුණාකර බර අගයන් පරීක්ෂා කරන්න.
          </span>
        </div>
      )}

      {/* Supplier autocomplete datalist */}
      <datalist id="supplier-card-list">
        {suppliers.map((s) => (
          <option key={s.id} value={s.cardNo}>
            {s.name}
          </option>
        ))}
      </datalist>

      {/* Scrollable ruled ledger grid mirroring the exact 10 paper columns */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-sm">
          <thead>
            <tr className="bg-[#EEF2EE] text-[#1D2820]">
              <th className="w-11 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold">
                #
              </th>
              <th className="w-24 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                කාඩ්
                <br />
                අංකය
              </th>
              <th className="min-w-[200px] border-b border-r border-[#C4CCC3] px-3 py-2.5 text-left text-xs font-semibold">
                නම
              </th>
              <th className="w-20 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                ගෝනි
                <br />
                ගණන
              </th>
              <th className="w-24 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                මුළු
                <br />
                බර
              </th>
              <th className="w-20 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                ගෝනි
                <br />
                බර
              </th>
              <th className="w-24 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                ප්‍රමිතියෙන්
                <br />
                තොර
              </th>
              <th className="w-20 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                වතුර
              </th>
              <th className="w-20 border-b border-r border-[#C4CCC3] px-2 py-2.5 text-center text-xs font-semibold leading-tight">
                වෙනත්
              </th>
              <th className="w-28 border-b border-r border-[#C4CCC3] bg-[#E3EDE6] px-2 py-2.5 text-center text-xs font-bold leading-tight text-[#143B21]">
                ශුද්ධ
                <br />
                බර (kg)
              </th>
              <th className="w-16 border-b border-[#C4CCC3] px-1 py-2.5 text-center text-xs font-medium text-[#525E55]">
                මකන්න
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={11}
                  className="border-b border-[#D8DDD7] px-4 py-10 text-center text-sm text-[#525E55]"
                >
                  "{searchQuery}" සඳහා ගැලපෙන සටහන් හමු නොවීය.
                </td>
              </tr>
            ) : (
              visibleRows.map((row, visibleIdx) => {
                const originalIndex = sheet.rows.indexOf(row);
                const empty = isRowEmpty(row);
                const showNet = hasAnyWeight(row);
                const netWeight = calculateRowNetWeight(row);
                const isNegative = showNet && netWeight < 0;

                return (
                  <tr
                    key={row.id}
                    className={`group transition-colors ${
                      isNegative
                        ? 'bg-[#FDF7E8]/70 hover:bg-[#FDF7E8]'
                        : 'hover:bg-[#F7FAF8]'
                    }`}
                  >
                    <td className="border-b border-r border-[#D0D7CF] bg-[#FAFBFA] px-2 py-1 text-center font-mono text-xs text-[#6B776D] tabular-nums">
                      {originalIndex + 1}
                    </td>

                    {COLUMN_ORDER.map((colKey) => {
                      const isText = colKey === 'cardNo' || colKey === 'name';
                      const isCount = colKey === 'bagCount';
                      return (
                        <td
                          key={colKey}
                          className="border-b border-r border-[#D0D7CF] p-0"
                        >
                          <input
                            ref={(el) => {
                              inputRefs.current[`${visibleIdx}_${colKey}`] = el;
                            }}
                            type={isText ? 'text' : 'number'}
                            inputMode={
                              colKey === 'name'
                                ? 'text'
                                : isCount
                                  ? 'numeric'
                                  : 'decimal'
                            }
                            step={isCount ? '1' : '0.1'}
                            min={isText ? undefined : '0'}
                            list={colKey === 'cardNo' ? 'supplier-card-list' : undefined}
                            value={row[colKey]}
                            onChange={(e) => onUpdateRowCell(row.id, colKey, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, visibleIdx, colKey)}
                            aria-label={`පේළිය ${originalIndex + 1} ${colKey}`}
                            className={`h-10 w-full bg-transparent px-2.5 text-sm text-[#17201A] outline-none transition-colors focus:bg-[#ECF4EE] focus:ring-2 focus:ring-inset focus:ring-[#1E5631] ${
                              isText
                                ? colKey === 'cardNo'
                                  ? 'font-mono text-center tabular-nums'
                                  : 'text-left font-medium'
                                : 'font-mono text-right tabular-nums'
                            }`}
                          />
                        </td>
                      );
                    })}

                    <td
                      className={`border-b border-r border-[#D0D7CF] px-3 py-1 text-right font-mono text-sm font-bold tabular-nums ${
                        isNegative
                          ? 'bg-[#FCECC8] text-[#8A5200]'
                          : 'bg-[#F2F7F4] text-[#143B21]'
                      }`}
                    >
                      {showNet ? formatWeightFixed(netWeight) : ''}
                    </td>

                    <td className="border-b border-[#D0D7CF] px-1 text-center">
                      <div className="flex items-center justify-center gap-0.5">
                        {!empty && (
                          <button
                            type="button"
                            onClick={() => onClearRow(row.id)}
                            title="පේළිය හිස් කරන්න"
                            aria-label={`පේළිය ${originalIndex + 1} හිස් කරන්න`}
                            className="cursor-pointer rounded p-1.5 text-[#7A857C] transition-colors hover:bg-[#EEF2EE] hover:text-[#17201A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631]"
                          >
                            <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteRow(row.id)}
                          title="පේළිය ඉවත් කරන්න"
                          aria-label={`පේළිය ${originalIndex + 1} ඉවත් කරන්න`}
                          className="cursor-pointer rounded p-1.5 text-[#8A948C] transition-colors hover:bg-[#FDECEC] hover:text-[#B91C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          <tfoot>
            <tr className="bg-[#EBF0EC] font-bold text-[#143B21]">
              <td
                colSpan={3}
                className="border-t-2 border-r border-[#B8C2B7] px-3 py-3 text-right text-sm"
              >
                මුළු එකතුව ({totals.filledCount} සටහන්)
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {totals.bagCount > 0 ? formatWeightFixed(totals.bagCount) : '0'}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {formatWeightFixed(totals.grossWeight)}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {formatWeightFixed(totals.bagWeight)}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {formatWeightFixed(totals.rejectedWeight)}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {formatWeightFixed(totals.waterWeight)}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] px-2.5 py-3 text-right font-mono text-sm tabular-nums">
                {formatWeightFixed(totals.otherWeight)}
              </td>
              <td className="border-t-2 border-r border-[#B8C2B7] bg-[#DCE8DF] px-3 py-3 text-right font-mono text-base font-bold tabular-nums text-[#143B21]">
                {formatWeightFixed(totals.netWeight)}
              </td>
              <td className="border-t-2 border-[#B8C2B7]" />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Footer actions + notes */}
      <div className="flex flex-col gap-4 border-t border-[#D4DAD2] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAddRows(1)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#1E5631] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E5631] transition-colors hover:bg-[#F2F7F4] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            පේළියක් එක් කරන්න
          </button>
          <button
            type="button"
            onClick={() => onAddRows(5)}
            className="cursor-pointer rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-medium text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
          >
            + පේළි 5
          </button>
          <button
            type="button"
            onClick={() => onAddRows(10)}
            className="cursor-pointer rounded-md border border-[#CDD4CC] bg-white px-3 py-1.5 text-xs font-medium text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
          >
            + පේළි 10
          </button>
          {blankTrailingCount > 3 && (
            <button
              type="button"
              onClick={onTrimBlankRows}
              className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium text-[#525E55] transition-colors hover:bg-[#F5F6F4] hover:text-[#17201A] whitespace-nowrap"
            >
              අමතර හිස් පේළි ඉවත් කරන්න
            </button>
          )}
        </div>

        <p className="text-xs text-[#647067]">
          Enter ඔබා ඊළඟ පේළියට යන්න · දත්ත ස්වයංක්‍රීයව උපාංගයේ සුරැකේ
        </p>
      </div>

      {/* Optional notes area */}
      <div className="border-t border-[#E6EAE5] px-4 py-3 sm:px-6">
        <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
          විශේෂ සටහන් (අවශ්‍ය නම්)
          <input
            type="text"
            value={sheet.notes}
            onChange={(e) => onUpdateSheetMeta({ notes: e.target.value })}
            placeholder="උදා: වැසි දිනය, උදෑසන වටය..."
            className="h-9 rounded-md border border-[#E0E5DF] bg-[#FAFBFA] px-3 text-sm text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
          />
        </label>
      </div>
    </section>
  );
}
