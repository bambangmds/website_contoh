import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 right-4 md:right-auto z-50 flex items-center gap-2.5 rounded-md bg-[#12343B] px-4 py-2.5 text-sm font-medium text-[#EEF3F8] shadow-xl shadow-black/60 border border-[#1F535E]"
    >
      <WifiOff className="w-4 h-4 text-[#F5B971] shrink-0" aria-hidden="true" />
      <span>Mode offline — menampilkan data terakhir yang tersimpan di perangkat.</span>
    </div>
  );
}
