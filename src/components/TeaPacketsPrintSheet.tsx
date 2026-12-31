import type {
  AppSettings,
  MonthlyTeaPacketSummary,
  PrintMode,
  TeaPacketEntry,
} from '../types';
import {
  formatDisplayDate,
  formatMonthLabelSi,
  formatWeightFixed,
  getTodayISO,
  roundWeight,
} from '../utils/calculations';

interface TeaPacketsPrintSheetProps {
  mode: Extract<PrintMode, 'tea-monthly' | 'tea-daily'>;
  selectedDate: string;
  monthISO: string;
  settings: AppSettings;
  entries: TeaPacketEntry[];
  summaries: MonthlyTeaPacketSummary[];
  pricePerPacket: number;
}

function formatMoney(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function TeaPacketsPrintSheet({
  mode,
  selectedDate,
  monthISO,
  settings,
  entries,
  summaries,
  pricePerPacket,
}: TeaPacketsPrintSheetProps) {
  const printDate = formatDisplayDate(getTodayISO());

  if (mode === 'tea-daily') {
    const dayEntries = entries
      .filter((e) => e.date === selectedDate)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const activeMonth = selectedDate.slice(0, 7);
    const upToDateTotal = roundWeight(
      entries
        .filter((e) => (e.date || '').startsWith(activeMonth) && e.date <= selectedDate)
        .reduce((sum, e) => sum + e.packets, 0),
    );
    const dayTotal = roundWeight(dayEntries.reduce((sum, e) => sum + e.packets, 0));

    return (
      <div className="print-only print-sheet hidden bg-white text-black">
        <div className="mb-3 border-b-2 border-black pb-2 text-center">
          <h1 className="text-[19px] font-bold text-black">
            {settings.defaultTitle} - තේ කොල පැකට් ලේඛණය
          </h1>
          <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-black">
            <span>{settings.defaultRoute}</span>
            <span>
              දිනය: <span className="font-mono font-bold tabular-nums">{formatDisplayDate(selectedDate)}</span>
            </span>
            <span>
              මුළු එකතුව (මෙම දිනය වෙද්දී):{' '}
              <span className="font-mono font-bold tabular-nums">{formatWeightFixed(upToDateTotal)}</span>
            </span>
          </div>
        </div>

        <table className="print-table w-full border-collapse text-[11px]">
          <thead>
            <tr className="bg-[#f0f0f0]">
              <th className="w-[8%] border border-black px-1 py-1.5 text-center font-semibold">#</th>
              <th className="w-[14%] border border-black px-1.5 py-1.5 text-center font-semibold">කාඩ් අංකය</th>
              <th className="border border-black px-2 py-1.5 text-left font-semibold">නම</th>
              <th className="w-[16%] border border-black px-2 py-1.5 text-right font-bold">පැකට් ගණන</th>
              <th className="w-[20%] border border-black px-2 py-1.5 text-left font-semibold">සටහන</th>
            </tr>
          </thead>
          <tbody>
            {dayEntries.map((e, idx) => (
              <tr key={e.id} className="h-[26px]">
                <td className="border border-black px-1 text-center font-mono text-[10px]">
                  {idx + 1}
                </td>
                <td className="border border-black px-1.5 text-center font-mono font-semibold tabular-nums">
                  {e.cardNo || '—'}
                </td>
                <td className="border border-black px-2 text-left">{e.name || '—'}</td>
                <td className="border border-black px-2 text-right font-mono font-bold tabular-nums">
                  {formatWeightFixed(e.packets)}
                </td>
                <td className="border border-black px-2 text-left text-[10px]">{e.note ?? ''}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="h-[28px] bg-[#efefef] font-bold">
              <td colSpan={3} className="border border-black px-2 text-right">
                {formatDisplayDate(selectedDate)} දින මුළු පැකට් ගණන
              </td>
              <td className="border border-black px-2 text-right font-mono tabular-nums">
                {formatWeightFixed(dayTotal)}
              </td>
              <td className="border border-black px-2 text-[10px]">
                එකතුව: {formatWeightFixed(upToDateTotal)}
              </td>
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

  // Monthly A4 summary sheet
  const totalPackets = roundWeight(summaries.reduce((s, item) => s + item.totalPackets, 0));
  const totalAmount = pricePerPacket > 0 ? roundWeight(totalPackets * pricePerPacket) : 0;

  return (
    <div className="print-only print-sheet hidden bg-white text-black">
      <div className="mb-3 border-b-2 border-black pb-2 text-center">
        <h1 className="text-[19px] font-bold text-black">
          {settings.defaultTitle} - මාසික තේ කොල පැකට් වාර්තාව
        </h1>
        <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-black">
          <span>{settings.defaultRoute}</span>
          <span className="font-semibold">මාසය: {formatMonthLabelSi(monthISO)}</span>
          <span>
            දිනය: <span className="font-mono font-bold tabular-nums">{printDate}</span>
          </span>
        </div>
      </div>

      <table className="print-table w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-[#f0f0f0]">
            <th className="w-[6%] border border-black px-1 py-1.5 text-center font-semibold">#</th>
            <th className="w-[12%] border border-black px-1 py-1.5 text-center font-semibold">කාඩ් අංකය</th>
            <th className="w-[26%] border border-black px-2 py-1.5 text-left font-semibold">නම</th>
            <th className="border border-black px-2 py-1.5 text-left font-semibold">
              ගත් දින (පැකට් ගණන)
            </th>
            <th className="w-[12%] border border-black px-1.5 py-1.5 text-right font-bold">
              මුළු පැකට්
            </th>
            {pricePerPacket > 0 && (
              <th className="w-[15%] border border-black px-1.5 py-1.5 text-right font-bold">
                වටිනාකම (රු.)
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {summaries.map((s, idx) => (
            <tr key={s.cardKey} className="h-[24px]">
              <td className="border border-black px-1 text-center font-mono text-[10px]">
                {idx + 1}
              </td>
              <td className="border border-black px-1 text-center font-mono font-semibold tabular-nums">
                {s.cardNo || '—'}
              </td>
              <td className="border border-black px-2 text-left">{s.name || '—'}</td>
              <td className="border border-black px-2 text-left text-[10px]">
                {s.entries
                  .map((e) => `${formatDisplayDate(e.date).slice(5)} (${formatWeightFixed(e.packets)})`)
                  .join(', ')}
              </td>
              <td className="border border-black px-1.5 text-right font-mono font-bold tabular-nums">
                {formatWeightFixed(s.totalPackets)}
              </td>
              {pricePerPacket > 0 && (
                <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                  {formatMoney(roundWeight(s.totalPackets * pricePerPacket))}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="h-[28px] bg-[#efefef] font-bold">
            <td colSpan={4} className="border border-black px-2 text-right">
              මුළු එකතුව ({summaries.length} දෙනෙක්)
            </td>
            <td className="border border-black px-1.5 text-right font-mono tabular-nums">
              {formatWeightFixed(totalPackets)}
            </td>
            {pricePerPacket > 0 && (
              <td className="border border-black px-1.5 text-right font-mono tabular-nums">
                {formatMoney(totalAmount)}
              </td>
            )}
          </tr>
        </tfoot>
      </table>

      {pricePerPacket > 0 && (
        <p className="mt-2 text-right text-[11px] font-medium text-black">
          පැකට් 1ක මිල: <span className="font-mono font-bold">රු. {formatMoney(pricePerPacket)}</span>
        </p>
      )}

      <div className="mt-12 flex items-end justify-between px-4 text-[11px] text-black">
        <div className="w-48 border-t border-black pt-1 text-center">රැස්කරන්නාගේ අත්සන</div>
        <div className="w-48 border-t border-black pt-1 text-center">පරීක්ෂා කළ අයගේ අත්සන</div>
      </div>
    </div>
  );
}
