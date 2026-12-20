'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true;
}

function getServerSnapshot() {
  return true;
}

export function NetworkStatusBanner() {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerSnapshot
  );
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
    } else if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      toast({
        title: 'Back Online',
        description: 'Your internet connection has been restored.',
      });
    }
  }, [isOnline]);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 w-full border-b border-amber-500/30 bg-amber-500/15 backdrop-blur-md px-4 py-2 text-xs text-amber-950 dark:text-amber-200"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate font-medium">
            You are offline. Cloud sync and sign-in are paused, while local analytics remain available.
          </span>
        </div>
        <Link
          href="/offline"
          className="shrink-0 rounded-md border border-amber-500/40 bg-background/60 px-2.5 py-1 text-[11px] font-semibold hover:bg-background transition-colors"
        >
          Details
        </Link>
      </div>
    </div>
  );
}
