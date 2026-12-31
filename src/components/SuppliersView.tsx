import { useRef, useState } from 'react';
import { Plus, Trash2, Edit2, Check, X, RefreshCw, Search, FileText } from 'lucide-react';
import type { Supplier } from '../types';
import { findSupplierByCardNo } from '../utils/calculations';

interface SuppliersViewProps {
  suppliers: Supplier[];
  onAddSupplier: (cardNo: string, name: string, route?: string, phone?: string) => void;
  onUpdateSupplier: (id: string, patch: Partial<Omit<Supplier, 'id'>>) => void;
  onDeleteSupplier: (id: string) => void;
  onSyncFromSheets: () => number;
  onOpenMonthlyReportForCard: (cardNo: string) => void;
}

type RouteFilter = 'all' | 'ගොමිල' | 'ඇහැලකන්ද';

export function SuppliersView({
  suppliers,
  onAddSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onSyncFromSheets,
  onOpenMonthlyReportForCard,
}: SuppliersViewProps) {
  const [cardNo, setCardNo] = useState('');
  const [name, setName] = useState('');
  const [route, setRoute] = useState<string>('ගොමිල');
  const [phone, setPhone] = useState('');
  const [query, setQuery] = useState('');
  const [routeFilter, setRouteFilter] = useState<RouteFilter>('all');
  const [syncNotice, setSyncNotice] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ cardNo: '', name: '', route: '', phone: '' });
  const cardInputRef = useRef<HTMLInputElement | null>(null);

  const existingMatch = cardNo.trim() ? findSupplierByCardNo(suppliers, cardNo) : undefined;

  const gomilaCount = suppliers.filter((s) => s.route === 'ගොමිල').length;
  const ahalakandaCount = suppliers.filter((s) => s.route === 'ඇහැලකන්ද').length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNo.trim() || !name.trim()) return;
    onAddSupplier(cardNo.trim(), name.trim(), route || undefined, phone.trim() || undefined);
    setCardNo('');
    setName('');
    setPhone('');
    cardInputRef.current?.focus();
  };

  const handleSync = () => {
    const added = onSyncFromSheets();
    setSyncNotice(
      added > 0
        ? `පැරණි ලේඛණ වලින් නව අංක සහ නම් ${added} ක් එක් කළා.`
        : 'ලේඛණ වල ඇති සියලුම අංක සහ නම් දැනටමත් මෙහි සුරැකී ඇත.',
    );
    setTimeout(() => setSyncNotice(''), 3200);
  };

  const normalized = query.trim().toLowerCase();
  const filtered = [...suppliers]
    .sort((a, b) => a.cardNo.localeCompare(b.cardNo, undefined, { numeric: true }))
    .filter((s) => {
      if (routeFilter !== 'all' && s.route !== routeFilter) return false;
      if (!normalized) return true;
      return (
        s.cardNo.toLowerCase().includes(normalized) ||
        s.name.toLowerCase().includes(normalized)
      );
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#17201A]">අංක සහ නම් (සැපයුම්කරුවන්)</h1>
          <p className="mt-1 text-sm text-[#525E55]">
            මෙහි සුරකින කාඩ් අංකය ලේඛණයේ ටයිප් කළ සැණින් නම ස්වයංක්‍රීයව පිරේ · සුරැකි ගණන {suppliers.length}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CDD4CC] bg-white px-3.5 py-2 text-xs font-semibold text-[#37423A] transition-colors hover:bg-[#F5F6F4] whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          ලේඛණ වලින් එකතු කරන්න
        </button>
      </div>

      {syncNotice && (
        <div className="rounded-md border border-[#CFE0D4] bg-[#F2F7F4] px-4 py-2.5 text-sm font-medium text-[#143B21]">
          {syncNotice}
        </div>
      )}

      {/* Add supplier form */}
      <form
        onSubmit={handleAdd}
        className="rounded-lg border border-[#D4DAD2] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(20,59,33,0.04)]"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            කාඩ් අංකය
            <input
              ref={cardInputRef}
              type="text"
              value={cardNo}
              onChange={(e) => setCardNo(e.target.value)}
              placeholder="උදා: 06563"
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 font-mono text-sm font-semibold text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>
          <label className="sm:col-span-4 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            සැපයුම්කරුගේ නම
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="සම්පූර්ණ නම ටයිප් කරන්න"
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E5631]/15"
            />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            ප්‍රදේශය
            <select
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-2.5 text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
            >
              <option value="ගොමිල">ගොමිල</option>
              <option value="ඇහැලකන්ද">ඇහැලකන්ද</option>
              <option value="">වෙනත්</option>
            </select>
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-[#37423A]">
            දුරකථනය
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07X..."
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 font-mono text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
            />
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!cardNo.trim() || !name.trim()}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#1E5631] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#143B21] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {existingMatch ? 'යාවත්කාලීන' : 'සුරකින්න'}
            </button>
          </div>
        </div>
        {existingMatch && (
          <p className="mt-2 text-xs font-medium text-[#8A5200]">
            අංක {existingMatch.cardNo} දැනටමත් "{existingMatch.name}" නමින් ඇත. සුරැකුවහොත් එය නව නමට යාවත්කාලීන වේ.
          </p>
        )}
      </form>

      {/* Search & Route Filter */}
      {suppliers.length > 0 && (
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
              placeholder="කාඩ් අංකය හෝ නම අනුව සොයන්න..."
              className="h-10 w-full rounded-md border border-[#CDD4CC] bg-white pl-9 pr-3 text-sm text-[#17201A] placeholder:text-[#8E9990] focus:border-[#1E5631] focus:outline-none"
            />
          </div>

          <div className="inline-flex w-fit rounded-md border border-[#CDD4CC] bg-[#E9EDE8] p-0.5">
            <button
              type="button"
              onClick={() => setRouteFilter('all')}
              className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                routeFilter === 'all'
                  ? 'bg-white text-[#143B21] shadow-xs'
                  : 'text-[#525E55] hover:text-[#17201A]'
              }`}
            >
              සියල්ල ({suppliers.length})
            </button>
            <button
              type="button"
              onClick={() => setRouteFilter('ගොමිල')}
              className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                routeFilter === 'ගොමිල'
                  ? 'bg-white text-[#143B21] shadow-xs'
                  : 'text-[#525E55] hover:text-[#17201A]'
              }`}
            >
              ගොමිල ({gomilaCount})
            </button>
            <button
              type="button"
              onClick={() => setRouteFilter('ඇහැලකන්ද')}
              className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                routeFilter === 'ඇහැලකන්ද'
                  ? 'bg-white text-[#143B21] shadow-xs'
                  : 'text-[#525E55] hover:text-[#17201A]'
              }`}
            >
              ඇහැලකන්ද ({ahalakandaCount})
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#D4DAD2] bg-white shadow-[0_1px_2px_rgba(20,59,33,0.04)]">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#525E55]">
            {suppliers.length === 0
              ? 'තවම අංක සහ නම් සුරැකී නැත. ඉහත පෝරමයෙන් පළමු කාඩ් අංකය සහ නම එක් කරන්න.'
              : 'ගැලපෙන සැපයුම්කරුවෙකු හමු නොවීය.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#D4DAD2] bg-[#EEF2EE] text-left text-xs font-semibold text-[#37423A]">
                  <th className="w-28 px-4 py-3">කාඩ් අංකය</th>
                  <th className="px-4 py-3">නම</th>
                  <th className="w-32 px-4 py-3">ප්‍රදේශය</th>
                  <th className="w-36 px-4 py-3">දුරකථනය</th>
                  <th className="w-32 px-4 py-3 text-right">මාසික වාර්තාව</th>
                  <th className="w-24 px-4 py-3 text-right">ක්‍රියා</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EAE5]">
                {filtered.map((s) => {
                  const isEditing = editingId === s.id;
                  return (
                    <tr key={s.id} className="hover:bg-[#FAFBFA]">
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.cardNo}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, cardNo: e.target.value }))
                            }
                            className="h-8 w-full rounded border border-[#1E5631] px-2 font-mono text-sm"
                          />
                        ) : (
                          <span className="font-mono font-bold text-[#143B21] tabular-nums">
                            {s.cardNo}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.name}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, name: e.target.value }))
                            }
                            className="h-8 w-full rounded border border-[#1E5631] px-2 text-sm"
                          />
                        ) : (
                          <span className="font-medium text-[#17201A]">{s.name}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <select
                            value={editDraft.route}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, route: e.target.value }))
                            }
                            className="h-8 w-full rounded border border-[#1E5631] bg-white px-1.5 text-xs"
                          >
                            <option value="ගොමිල">ගොමිල</option>
                            <option value="ඇහැලකන්ද">ඇහැලකන්ද</option>
                            <option value="">—</option>
                          </select>
                        ) : (
                          <span className="text-xs text-[#525E55]">{s.route || '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {isEditing ? (
                          <input
                            type="tel"
                            value={editDraft.phone}
                            onChange={(e) =>
                              setEditDraft((d) => ({ ...d, phone: e.target.value }))
                            }
                            className="h-8 w-full rounded border border-[#1E5631] px-2 font-mono text-sm"
                          />
                        ) : (
                          <span className="font-mono text-xs text-[#525E55]">
                            {s.phone || '—'}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenMonthlyReportForCard(s.cardNo)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1E5631] hover:underline whitespace-nowrap"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          A4 බලන්න
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (editDraft.cardNo.trim() && editDraft.name.trim()) {
                                    onUpdateSupplier(s.id, {
                                      cardNo: editDraft.cardNo.trim(),
                                      name: editDraft.name.trim(),
                                      route: editDraft.route || undefined,
                                      phone: editDraft.phone.trim() || undefined,
                                    });
                                    setEditingId(null);
                                  }
                                }}
                                aria-label="සුරකින්න"
                                className="cursor-pointer rounded p-1.5 text-[#1E5631] hover:bg-[#E7F0EA]"
                              >
                                <Check className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                aria-label="අවලංගු කරන්න"
                                className="cursor-pointer rounded p-1.5 text-[#525E55] hover:bg-[#EEF2EE]"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(s.id);
                                  setEditDraft({
                                    cardNo: s.cardNo,
                                    name: s.name,
                                    route: s.route ?? '',
                                    phone: s.phone ?? '',
                                  });
                                }}
                                aria-label="සංස්කරණය කරන්න"
                                className="cursor-pointer rounded p-1.5 text-[#525E55] hover:bg-[#EEF2EE] hover:text-[#17201A]"
                              >
                                <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSupplier(s.id)}
                                aria-label="මකන්න"
                                className="cursor-pointer rounded p-1.5 text-[#7A857C] hover:bg-[#FDECEC] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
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
    </div>
  );
}
