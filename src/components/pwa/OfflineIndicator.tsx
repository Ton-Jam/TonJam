import React from 'react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(var(--tj-nav-height,64px)+env(safe-area-inset-bottom,0px)+12px)] lg:bottom-6 left-3 right-3 sm:left-4 sm:right-auto z-50 flex items-center justify-between sm:justify-start gap-2.5 rounded-xl bg-amber-500/95 text-[#061426] px-3.5 py-2 text-xs font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span className="truncate">Offline Mode — Playing downloaded tracks.</span>
      </div>
      <Link
        to="/library/downloads"
        className="min-h-[36px] px-2 flex items-center underline font-bold hover:opacity-80 transition-opacity shrink-0"
      >
        Downloads
      </Link>
    </div>
  );
};
