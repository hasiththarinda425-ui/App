import { useState } from 'react';
import { X } from 'lucide-react';
import type { AppSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      defaultTitle: draft.defaultTitle.trim() || 'දළු කිරුම් ලේඛණය',
      defaultRoute: draft.defaultRoute.trim() || 'ඇහැලකන්ද / ගොමිල',
      weightPerBagKg: Math.max(0, Number(draft.weightPerBagKg) || 0),
      printMinRows: Math.min(40, Math.max(10, Math.round(Number(draft.printMinRows) || 28))),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg border border-[#D4DAD2] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E6EAE5] px-5 py-4">
          <h2 id="settings-title" className="text-base font-bold text-[#17201A]">
            ලේඛණ සැකසුම්
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="වසන්න"
            className="cursor-pointer rounded p-1 text-[#525E55] hover:bg-[#EEF2EE] hover:text-[#17201A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            පෙරනිමි ලේඛණ නම
            <input
              type="text"
              value={draft.defaultTitle}
              onChange={(e) => setDraft((d) => ({ ...d, defaultTitle: e.target.value }))}
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            පෙරනිමි ප්‍රදේශය / මාර්ගය
            <input
              type="text"
              value={draft.defaultRoute}
              onChange={(e) => setDraft((d) => ({ ...d, defaultRoute: e.target.value }))}
              className="h-10 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 text-sm text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="rounded-md border border-[#E2E6E1] bg-[#FAFBFA] p-3.5 space-y-3">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#17201A]">
                  ගෝනි බර ස්වයංක්‍රීයව ගණනය කරන්න
                </div>
                <div className="text-[11px] text-[#525E55]">
                  ගෝනි ගණන ඇතුළත් කළ විට ගෝනි බර ස්වයංක්‍රීයව පුරවයි
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.autoBagWeightEnabled}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, autoBagWeightEnabled: e.target.checked }))
                }
                className="h-4 w-4 accent-[#1E5631]"
              />
            </label>

            {draft.autoBagWeightEnabled && (
              <label className="flex flex-col gap-1 text-xs font-medium text-[#37423A]">
                එක් ගෝනියක බර (kg)
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={draft.weightPerBagKg}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, weightPerBagKg: parseFloat(e.target.value) || 0 }))
                  }
                  className="h-9 w-32 rounded-md border border-[#CDD4CC] bg-white px-2.5 font-mono text-sm tabular-nums focus:border-[#1E5631] focus:outline-none"
                />
              </label>
            )}
          </div>

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#37423A]">
            මුද්‍රණය කරන විට අවම පේළි ගණන (A4 පිටුවකට)
            <input
              type="number"
              min="10"
              max="40"
              step="1"
              value={draft.printMinRows}
              onChange={(e) =>
                setDraft((d) => ({ ...d, printMinRows: parseInt(e.target.value, 10) || 28 }))
              }
              className="h-10 w-32 rounded-md border border-[#CDD4CC] bg-[#FAFBFA] px-3 font-mono text-sm tabular-nums text-[#17201A] focus:border-[#1E5631] focus:bg-white focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-between gap-3 rounded-md border border-[#E2E6E1] bg-[#FAFBFA] px-3.5 py-3">
            <div>
              <div className="text-xs font-semibold text-[#17201A]">
                දුරකථනයට / පරිගණකයට ඇප් එකක් ලෙස
              </div>
              <div className="text-[11px] text-[#525E55]">
                Home Screen එකට දාගෙන offline භාවිතා කරන්න
              </div>
            </div>
            <PWAInstallButton compact />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6EAE5]">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md border border-[#CDD4CC] bg-white px-4 py-2 text-xs font-semibold text-[#37423A] hover:bg-[#F5F6F4]"
            >
              අවලංගු කරන්න
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-[#1E5631] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143B21]"
            >
              සුරකින්න
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
