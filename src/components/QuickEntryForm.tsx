import { useRef, useState } from 'react';
import { Calendar, Check, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { AppSettings, Supplier, WeighingRow } from '../types';
import {
  calculateRowDeductions,
  calculateRowNetWeight,
  findSupplierByCardNo,
  formatDisplayDate,
  formatWeightFixed,
  getTodayISO,
  hasAnyWeight,
  isRowEmpty,
  parseNum,
  roundWeight,
} from '../utils/calculations';

interface QuickEntryFormProps {
  rows: WeighingRow[];
  suppliers: Supplier[];
  settings: AppSettings;
  selectedDate: string;
  activeSheetDate: string;
  hasSheetForDate: boolean;
  onDateChange: (date: string) => void;
  onAddFilledRow: (
    data: Omit<WeighingRow, 'id'>,
    saveNewSupplier: boolean,
    entryDate: string,
  ) => void;
  onDeleteRow: (rowId: string) => void;
  onJumpToTable: () => void;
}

const EMPTY_DRAFT: Omit<WeighingRow, 'id' | 'manualNetOverride'> = {
  cardNo: '',
  name: '',
  bagCount: '',
  grossWeight: '',
  bagWeight: '',
  rejectedWeight: '',
  waterWeight: '',
  otherWeight: '',
};

export function QuickEntryForm({
  rows,
  suppliers,
  settings,
  selectedDate,
  activeSheetDate,
  hasSheetForDate,
  onDateChange,
  onAddFilledRow,
  onDeleteRow,
  onJumpToTable,
}: QuickEntryFormProps) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [autoMatched, setAutoMatched] = useState(false);
  const [saveNewSupplier, setSaveNewSupplier] = useState(true);
  const [savedNotice, setSavedNotice] = useState('');
  const cardInputRef = useRef<HTMLInputElement | null>(null);

  const todayISO = getTodayISO();
  const isShowingSelectedDateRows = activeSheetDate === selectedDate;
  const previewRow: WeighingRow = { id: 'preview', ...draft };
  const totalDeductions = calculateRowDeductions(previewRow);
  const netWeight = calculateRowNetWeight(previewRow);
  const isNegative = hasAnyWeight(previewRow) && netWeight < 0;

  const filledRows = isShowingSelectedDateRows
    ? rows.filter((r) => !isRowEmpty(r)).reverse()
    : [];
  const isNewCardWithName =
    draft.cardNo.trim() !== '' &&
    draft.name.trim() !== '' &&
    !findSupplierByCardNo(suppliers, draft.cardNo);

  const handleCardChange = (value: string) => {
    const match = findSupplierByCardNo(suppliers, value);
    setDraft((prev) => {
      const prevMatch = findSupplierByCardNo(suppliers, prev.cardNo);
      const nameWasAuto = autoMatched || !prev.name.trim() || prev.name === prevMatch?.name;
      if (match) {
        return {
          ...prev,
          cardNo: value,
          name: nameWasAuto ? match.name : prev.name,
        };
      }
      return {
        ...prev,
        cardNo: value,
        name: autoMatched ? '' : prev.name,
      };
    });
    setAutoMatched(Boolean(match));
  };

  const handleNameChange = (value: string) => {
    setAutoMatched(false);
    setDraft((p) => ({ ...p, name: value }));
  };

  const handleBagCountChange = (value: string) => {
    setDraft((prev) => {
      const next = { ...prev, bagCount: value };
      if (settings.autoBagWeightEnabled && value.trim() !== '') {
        const bags = parseNum(value);
        next.bagWeight = bags > 0 ? String(roundWeight(bags * settings.weightPerBagKg)) : '';
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate: WeighingRow = { id: 'tmp', ...draft };
    if (isRowEmpty(candidate)) return;

    const entryDate = selectedDate || todayISO;
    onAddFilledRow(draft, saveNewSupplier && isNewCardWithName, entryDate);
    const label = draft.name.trim() || draft.cardNo.trim() || 'සටහන';
    setSavedNotice(
      `${formatDisplayDate(entryDate)} · ${label} (${formatWeightFixed(netWeight)} kg) ලේඛණයට එක් කළා`,
    );
    setDraft(EMPTY_DRAFT);
    setAutoMatched(false);
    cardInputRef.current?.focus();
    setTimeout(() => setSavedNotice(''), 2800);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 rounded-lg border border-[#D4DAD2] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,59,33,0.04)]"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E6EAE5] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#17201A]">පහසු දත්ත ඇතුළත් කිරීම</h2>
            <p className="mt-0.5 text-xs text-[#525E55]">
              කාඩ් අංකය ටයිප් කළ සැණින් සුරැකි නම ස්වයංක්‍රීයව පිරේ
            </p>
          </div>
          {settings.autoBagWeightEnabled && (
            <span className="shrink-0 text-xs font-medium text-[#1E5631]">
              ගෝනියකට {settings.weightPerBagKg} kg
            </span>
          )}
        </div>

        <datalist id="quick-supplier-cards">
          {suppliers.map((s) => (
            <option key={s.id} value={s.cardNo}>
              {s.name}
            </option>
          ))}
        </datalist>

        <div className="mt-4 flex flex-col gap-2 rounded-md border border-[#E2E6E1] bg-[#F7FAF8] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex flex-1 flex-col gap-1 text-xs font-semibold text-[#37423A] sm:flex-row sm:items-center sm:gap-3">
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[#143B21]">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              දිනය
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              aria-label="සටහන් කරන දිනය"
              className="h-10 w-full rounded-md border border-[#C6CFC5] bg-white px-3 font-mono text-sm font-semibold text-[#17201A] focus:border-[#1E5631] focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15 sm:w-44"
            />
          </label>
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            {!hasSheetForDate && selectedDate && (
              <span className="text-[11px] font-medium text-[#8A5200]">
                මේ දිනයට අලුත් ලේඛණයක් සැදේ
              </span>
            )}
            {selectedDate !== todayISO && (
              <button
                type="button"
                onClick={() => onDateChange(todayISO)}
                className="cursor-pointer whitespace-nowrap rounded border border-[#CDD4CC] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E5631] hover:bg-[#E7F0EA]"
              >
                අද
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <label className="sm:col-span-4 flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            කාඩ් අංකය
            <input
              ref={cardInputRef}
              type="text"
              list="quick-supplier-cards"
              value={draft.cardNo}
              onChange={(e) => handleCardChange(e.target.value)}
              placeholder="උදා: 104"
              className="h-12 rounded-md border border-[#C6CFC5] bg-[#FAFBFA] px-3.5 font-mono text-base font-semibold text-[#17201A] placeholder:font-sans placeholder:font-normal placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>

          <label className="sm:col-span-8 flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            <span className="flex items-center justify-between gap-2">
              <span>සැපයුම්කරුගේ නම</span>
              {autoMatched && (
                <span className="text-[11px] font-semibold text-[#1E5631]">
                  අංකයෙන් ස්වයංක්‍රීයව පිරුණා
                </span>
              )}
            </span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="කාඩ් අංකය අනුව ස්වයංක්‍රීයව පිරේ"
              className={`h-12 rounded-md border px-3.5 text-base font-medium text-[#17201A] placeholder:font-normal placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15 ${
                autoMatched
                  ? 'border-[#1E5631]/50 bg-[#F2F7F4]'
                  : 'border-[#C6CFC5] bg-[#FAFBFA]'
              }`}
            />
          </label>

          {isNewCardWithName && (
            <div className="sm:col-span-12">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#37423A]">
                <input
                  type="checkbox"
                  checked={saveNewSupplier}
                  onChange={(e) => setSaveNewSupplier(e.target.checked)}
                  className="h-4 w-4 accent-[#1E5631]"
                />
                මෙම නව අංකය ({draft.cardNo.trim()}) සහ නම ඉදිරියටත් ස්වයංක්‍රීයව පිරීමට සුරකින්න
              </label>
            </div>
          )}

          <label className="sm:col-span-6 flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            ගෝනි ගණන
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={draft.bagCount}
              onChange={(e) => handleBagCountChange(e.target.value)}
              placeholder="0"
              className="h-12 rounded-md border border-[#C6CFC5] bg-[#FAFBFA] px-3.5 text-right font-mono text-base tabular-nums text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>

          <label className="sm:col-span-6 flex flex-col gap-1.5 text-xs font-semibold text-[#143B21]">
            මුළු බර (kg)
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.1"
              value={draft.grossWeight}
              onChange={(e) => setDraft((p) => ({ ...p, grossWeight: e.target.value }))}
              placeholder="0.0"
              className="h-12 rounded-md border border-[#1E5631]/40 bg-[#F4F8F5] px-3.5 text-right font-mono text-lg font-semibold tabular-nums text-[#143B21] placeholder:text-[#8DA694] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/20"
            />
          </label>

          <div className="sm:col-span-12 pt-1">
            <p className="text-xs font-semibold text-[#525E55]">අඩුකිරීම් (kg)</p>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
                ගෝනි බර
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={draft.bagWeight}
                  onChange={(e) => setDraft((p) => ({ ...p, bagWeight: e.target.value }))}
                  placeholder="0"
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
                ප්‍රමිතියෙන් තොර
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={draft.rejectedWeight}
                  onChange={(e) => setDraft((p) => ({ ...p, rejectedWeight: e.target.value }))}
                  placeholder="0"
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
                වතුර
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={draft.waterWeight}
                  onChange={(e) => setDraft((p) => ({ ...p, waterWeight: e.target.value }))}
                  placeholder="0"
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[#525E55]">
                වෙනත්
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.1"
                  value={draft.otherWeight}
                  onChange={(e) => setDraft((p) => ({ ...p, otherWeight: e.target.value }))}
                  placeholder="0"
                  className="h-11 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-right font-mono text-sm tabular-nums text-[#17201A] placeholder:text-[#9AA59C] focus:border-[#1E5631] focus:bg-white focus:outline-none"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Live Net Weight Summary */}
        <div
          className={`mt-6 flex flex-col gap-2 rounded-md border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
            isNegative
              ? 'border-[#EED9A4] bg-[#FDF7E8] text-[#8A5200]'
              : 'border-[#CFE0D4] bg-[#F2F7F4] text-[#143B21]'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            {isNegative && <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>
              ශුද්ධ බර (මුළු අඩුකිරීම්:{' '}
              <span className="font-mono tabular-nums">{formatWeightFixed(totalDeductions)} kg</span>)
            </span>
          </div>
          <div className="font-mono text-2xl font-bold tabular-nums">
            {formatWeightFixed(netWeight)} <span className="text-sm font-medium">kg</span>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isRowEmpty(previewRow)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-[#1E5631] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#143B21] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            ලේඛණයට එක් කරන්න
          </button>

          {savedNotice && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E5631]">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{savedNotice}</span>
            </div>
          )}
        </div>
      </form>

      {/* Recently added entries list */}
      <aside className="lg:col-span-5 rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
        <div className="flex items-center justify-between border-b border-[#E6EAE5] px-5 py-4">
          <h3 className="text-sm font-bold text-[#17201A]">
            {formatDisplayDate(selectedDate)} සටහන් ({filledRows.length})
          </h3>
          <button
            type="button"
            onClick={onJumpToTable}
            className="cursor-pointer text-xs font-semibold text-[#1E5631] hover:underline whitespace-nowrap"
          >
            සම්පූර්ණ වගුව බලන්න
          </button>
        </div>

        {filledRows.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#647067]">
            {formatDisplayDate(selectedDate)} දිනයට තවම සටහන් කිසිවක් ඇතුළත් කර නැත. වම් පැත්තේ පෝරමයෙන් පළමු සටහන එක් කරන්න.
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEFEA] max-h-[520px] overflow-y-auto">
            {filledRows.slice(0, 15).map((row) => {
              const net = calculateRowNetWeight(row);
              const ded = calculateRowDeductions(row);
              return (
                <li
                  key={row.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#F8FAF8]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#17201A]">
                      {row.name || 'නම සඳහන් නැත'}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#525E55]">
                      {row.cardNo && (
                        <>
                          <span className="font-mono tabular-nums">කාඩ් {row.cardNo}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      {row.bagCount && (
                        <>
                          <span className="font-mono tabular-nums">ගෝනි {row.bagCount}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="font-mono tabular-nums">
                        මුළු {row.grossWeight || '0'}
                      </span>
                      {ded > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            අඩු {formatWeightFixed(ded)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        net < 0 ? 'text-[#8A5200]' : 'text-[#143B21]'
                      }`}
                    >
                      {formatWeightFixed(net)} kg
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      aria-label="සටහන මකන්න"
                      className="cursor-pointer rounded p-1.5 text-[#8A948C] hover:bg-[#FDECEC] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
    </div>
  );
}
