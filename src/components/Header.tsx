import { Printer } from 'lucide-react';
import type { ActiveTab } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onPrint: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'sheet', label: 'ලේඛණය' },
  { id: 'tea', label: 'තේ කොල' },
  { id: 'lookup', label: 'අංක සෙවුම' },
  { id: 'monthly', label: 'මාසික වාර්තාව' },
  { id: 'archive', label: 'පැරණි ලේඛණ' },
  { id: 'suppliers', label: 'අංක සහ නම්' },
];

export function Header({ activeTab, onTabChange, onPrint }: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#D8DDD7] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-6 sm:px-6">
        <button
          type="button"
          onClick={() => onTabChange('sheet')}
          className="min-w-0 cursor-pointer truncate whitespace-nowrap text-left text-base font-bold tracking-tight text-[#143B21] transition-colors hover:text-[#1E5631] sm:text-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2 rounded"
        >
          <span className="sm:hidden">දළු කිරුම්</span>
          <span className="hidden sm:inline">දළු කිරුම් ලේඛණය</span>
        </button>

        <nav
          aria-label="ප්‍රධාන මෙනුව"
          className="hidden lg:flex items-center gap-4 xl:gap-5"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] rounded ${
                  active
                    ? 'text-[#143B21]'
                    : 'text-[#525E55] hover:text-[#17201A]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1E5631]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#1E5631] px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#143B21] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E5631] focus-visible:ring-offset-2 sm:gap-2 sm:px-4 sm:text-sm"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">මුද්‍රණය කරන්න</span>
            <span className="sm:hidden">Print</span>
          </button>
        </div>
      </div>

      {/* Compact scrollable mobile/tablet navigation row */}
      <nav
        aria-label="ජංගම මෙනුව"
        className="flex lg:hidden overflow-x-auto border-t border-[#E6EAE5] bg-[#FAFBFA] px-1"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex-1 cursor-pointer whitespace-nowrap border-b-2 px-2.5 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#1E5631] text-[#143B21] bg-white'
                  : 'border-transparent text-[#525E55]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
