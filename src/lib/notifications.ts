import type { User } from 'firebase/auth';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { computeInventoryHealth } from '@/lib/inventory-health';
import { computeDatasetKey, isForecastValidForDataset, type StoredForecastPayload } from '@/lib/dataset-fingerprint';

export type NotificationSeverity = 'critical' | 'warning' | 'info' | 'success';

export type NotificationCategory =
  | 'System'
  | 'Account'
  | 'Data Sources'
  | 'Inventory'
  | 'Promotions'
  | 'Forecasting';

export type AppNotification = {
  id: string;
  signature: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  desc: string;
  href: string;
  unread: boolean;
};

type NotificationPersistedState = {
  read: Record<string, true>;
  dismissed: Record<string, true>;
};

const STORAGE_KEY = 'commercecast-notifications-state';

function readPersistedState(): NotificationPersistedState {
  if (typeof window === 'undefined') return { read: {}, dismissed: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { read: {}, dismissed: {} };
    const parsed = JSON.parse(raw) as Partial<NotificationPersistedState>;
    return {
      read: parsed.read && typeof parsed.read === 'object' ? parsed.read : {},
      dismissed: parsed.dismissed && typeof parsed.dismissed === 'object' ? parsed.dismissed : {},
    };
  } catch {
    return { read: {}, dismissed: {} };
  }
}

function writePersistedState(state: NotificationPersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function markNotificationRead(signature: string): void {
  const state = readPersistedState();
  state.read[signature] = true;
  writePersistedState(state);
}

export function markAllNotificationsRead(items: AppNotification[]): void {
  const state = readPersistedState();
  items.forEach((item) => {
    state.read[item.signature] = true;
  });
  writePersistedState(state);
}

export function dismissNotification(signature: string): void {
  const state = readPersistedState();
  state.dismissed[signature] = true;
  state.read[signature] = true;
  writePersistedState(state);
}

export function resetDismissedNotifications(): void {
  const state = readPersistedState();
  state.dismissed = {};
  writePersistedState(state);
}

const SEVERITY_RANK: Record<NotificationSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
  success: 3,
};

export function computeAppNotifications({
  user,
  isOnline,
  pathname,
}: {
  user: User | null;
  isOnline: boolean;
  pathname: string;
}): { items: AppNotification[]; dismissedCount: number } {
  if (typeof window === 'undefined') return { items: [], dismissedCount: 0 };

  const persisted = readPersistedState();
  const candidates: Array<Omit<AppNotification, 'unread'> & { defaultUnread: boolean }> = [];

  // 1. Network status
  if (!isOnline) {
    candidates.push({
      id: 'offline-mode',
      signature: 'offline-mode:true',
      category: 'System',
      severity: 'warning',
      title: 'Offline mode active',
      desc: 'Cloud sync is paused until your internet connection returns.',
      href: '/dashboard/settings',
      defaultUnread: true,
    });
  }

  // 2. Account & Profile status
  if (user && !user.emailVerified) {
    candidates.push({
      id: 'verify-email',
      signature: `verify-email:${user.uid}`,
      category: 'Account',
      severity: 'warning',
      title: 'Verify your email address',
      desc: 'Confirm your email from Profile to secure account recovery.',
      href: '/dashboard/profile',
      defaultUnread: true,
    });
  }

  if (user) {
    let hasCompany = false;
    try {
      const rawProfile = window.localStorage.getItem(`commercecast_profile_${user.uid}`);
      const parsedProfile = rawProfile ? JSON.parse(rawProfile) : null;
      hasCompany = Boolean(parsedProfile?.companyName?.trim());
    } catch {
      hasCompany = false;
    }
    if (!hasCompany) {
      candidates.push({
        id: 'complete-profile',
        signature: `complete-profile:${user.uid}`,
        category: 'Account',
        severity: 'info',
        title: 'Complete organization profile',
        desc: 'Add your company name and industry to personalize executive reports.',
        href: '/dashboard/profile',
        defaultUnread: true,
      });
    }
  }

  // 3. Google Sheets connection status
  try {
    const rawToken = window.localStorage.getItem('google-auth-token');
    const parsedToken = rawToken ? JSON.parse(rawToken) : null;
    const rawSync = window.localStorage.getItem('google-sheet-sync-config');
    const parsedSync = rawSync ? JSON.parse(rawSync) : null;
    if (parsedToken?.accessToken || (parsedSync?.enabled && (parsedSync?.spreadsheetId || parsedSync?.sheetUrl))) {
      candidates.push({
        id: 'sheets-connected',
        signature: `sheets-connected:${parsedSync?.spreadsheetId || 'token'}`,
        category: 'Data Sources',
        severity: 'success',
        title: 'Google Sheets connected',
        desc: 'Live sheet sync is available in Data Sources.',
        href: '/dashboard/data-sources',
        defaultUnread: false,
      });
    }
  } catch {
    // ignore malformed sync state
  }

  // 4. Sales dataset, Inventory, Promotions & Forecasting
  try {
    const rawSales = window.localStorage.getItem('sales-data');
    const parsedSales = rawSales ? JSON.parse(rawSales) : null;
    const csv: string = parsedSales?.currentData || '';

    if (!csv.trim()) {
      candidates.push({
        id: 'no-data',
        signature: 'no-data:empty',
        category: 'Data Sources',
        severity: 'info',
        title: 'No dataset uploaded yet',
        desc: 'Upload a CSV or load the 60-day demo store dataset to unlock analytics.',
        href: '/dashboard/data-sources',
        defaultUnread: true,
      });
    } else {
      const { rows } = parseCommerceCsv(csv);
      if (rows.length > 0) {
        const datasetKey = computeDatasetKey(rows);

        if (rows.some((r) => r.stock_level !== undefined)) {
          const healthItems = computeInventoryHealth(rows);
          const outOfStock: string[] = [];
          const lowStock: string[] = [];
          const overStock: string[] = [];

          for (const item of healthItems) {
            if (item.status === 'Out of Stock') outOfStock.push(item.product_id);
            else if (item.status === 'Low Stock') lowStock.push(item.product_id);
            else if (item.is_overstocked) overStock.push(item.product_id);
          }

          if (outOfStock.length > 0) {
            candidates.push({
              id: 'out-of-stock',
              signature: `out-of-stock:${datasetKey}:${outOfStock.length}:${outOfStock.slice(0, 3).join(',')}`,
              category: 'Inventory',
              severity: 'critical',
              title: `${outOfStock.length} SKU${outOfStock.length > 1 ? 's' : ''} out of stock`,
              desc: `Immediate restock needed for ${outOfStock.slice(0, 3).join(', ')}.`,
              href: '/dashboard/inventory',
              defaultUnread: true,
            });
          }

          if (lowStock.length > 0) {
            candidates.push({
              id: 'low-stock',
              signature: `low-stock:${datasetKey}:${lowStock.length}:${lowStock.slice(0, 3).join(',')}`,
              category: 'Inventory',
              severity: 'warning',
              title: `${lowStock.length} SKU${lowStock.length > 1 ? 's' : ''} below reorder point`,
              desc: `Restock recommended for ${lowStock.slice(0, 3).join(', ')}.`,
              href: '/dashboard/inventory',
              defaultUnread: true,
            });
          }

          if (overStock.length > 0) {
            candidates.push({
              id: 'overstock',
              signature: `overstock:${datasetKey}:${overStock.length}:${overStock.slice(0, 3).join(',')}`,
              category: 'Promotions',
              severity: 'info',
              title: `${overStock.length} overstocked SKU${overStock.length > 1 ? 's' : ''}`,
              desc: `Consider running a promotion on ${overStock.slice(0, 3).join(', ')}.`,
              href: '/dashboard/promotions',
              defaultUnread: true,
            });
          }
        }

        // Forecast status (applies to all datasets regardless of stock_level column)
        let hasForecast = false;
        try {
          const rawForecast = window.localStorage.getItem('forecast-data');
          const parsedForecast = rawForecast
            ? (JSON.parse(rawForecast) as StoredForecastPayload)
            : null;
          hasForecast = isForecastValidForDataset(parsedForecast, datasetKey);
        } catch {
          hasForecast = false;
        }

        if (!hasForecast) {
          candidates.push({
            id: 'forecast-needed',
            signature: `forecast-needed:${datasetKey}`,
            category: 'Forecasting',
            severity: 'info',
            title: 'Run your first demand forecast',
            desc: `${rows.length} records synced. Generate a forecast to unlock future projections.`,
            href: '/dashboard/forecasting',
            defaultUnread: true,
          });
        } else {
          candidates.push({
            id: 'forecast-ready',
            signature: `forecast-ready:${datasetKey}`,
            category: 'Forecasting',
            severity: 'success',
            title: 'Demand forecast ready',
            desc: 'Your latest forecast is available to inspect or export in Reports.',
            href: '/dashboard/reports',
            defaultUnread: false,
          });
        }
      }
    }
  } catch {
    // ignore malformed sales storage
  }

  let dismissedCount = 0;
  const visible = candidates
    .filter((item) => {
      if (persisted.dismissed[item.signature]) {
        dismissedCount += 1;
        return false;
      }
      return true;
    })
    .map((item) => ({
      id: item.id,
      signature: item.signature,
      category: item.category,
      severity: item.severity,
      title: item.title,
      desc: item.desc,
      href: item.href,
      unread: persisted.read[item.signature] ? false : item.defaultUnread,
    }));

  // Sort by severity, boosting items matching current route
  visible.sort((a, b) => {
    const aMatchesRoute = a.href === pathname ? 0 : 1;
    const bMatchesRoute = b.href === pathname ? 0 : 1;
    if (aMatchesRoute !== bMatchesRoute) return aMatchesRoute - bMatchesRoute;
    return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
  });

  return { items: visible, dismissedCount };
}
