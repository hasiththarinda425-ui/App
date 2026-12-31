import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-md border border-[#EED9A4] bg-[#FDF7E8] px-3.5 py-2 text-xs font-semibold text-[#8A5200] shadow-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Offline ආකාරය — දත්ත දුරකථනයේ ආරක්ෂිතව සුරැකේ</span>
    </div>
  );
}
