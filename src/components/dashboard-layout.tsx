'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AreaChart,
  FileText,
  Gift,
  LayoutDashboard,
  Settings,
  Database,
  Scale,
  Package,
  Sun,
  Moon,
  Bell,
  CheckCheck,
  X,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useTheme } from '@/contexts/theme-context';
import { useState, useEffect, useCallback } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useUser } from '@/firebase';
import {
  computeAppNotifications,
  dismissNotification,
  markAllNotificationsRead,
  markNotificationRead,
  resetDismissedNotifications,
  type AppNotification,
  type NotificationSeverity,
} from '@/lib/notifications';
import { parseCommerceCsv } from '@/lib/csv-parser';

import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar';
import { UserNav } from '@/components/user-nav';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/dashboard/data-sources', icon: Database, label: 'Data Sources' },
  { href: '/dashboard/forecasting', icon: AreaChart, label: 'Forecasting' },
  { href: '/dashboard/inventory', icon: Package, label: 'Inventory' },
  { href: '/dashboard/promotions', icon: Gift, label: 'Promotions' },
  { href: '/dashboard/comparison', icon: Scale, label: 'Comparison' },
  { href: '/dashboard/reports', icon: FileText, label: 'Reports' },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/dashboard/data-sources': 'Data Sources',
  '/dashboard/forecasting': 'Demand Forecasting',
  '/dashboard/promotions': 'Promotions',
  '/dashboard/inventory': 'Inventory',
  '/dashboard/comparison': 'Sales Comparison',
  '/dashboard/reports': 'Reports',
  '/dashboard/profile': 'Profile',
  '/dashboard/settings': 'Settings',
};

const SEVERITY_DOT: Record<NotificationSeverity, string> = {
  critical: 'bg-destructive',
  warning: 'bg-amber-500',
  info: 'bg-primary',
  success: 'bg-emerald-500',
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useUser();
  const pageTitle = PAGE_TITLES[pathname] ?? 'Dashboard';
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [dismissedCount, setDismissedCount] = useState(0);
  const [datasetRecords, setDatasetRecords] = useState(0);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const visibleNotifications =
    notifFilter === 'unread' ? notifications.filter((n) => n.unread) : notifications;

  const refreshNotifications = useCallback(() => {
    const online = typeof navigator === 'undefined' ? true : navigator.onLine;
    const { items, dismissedCount: dismissed } = computeAppNotifications({
      user,
      isOnline: online,
      pathname,
    });
    setNotifications(items);
    setDismissedCount(dismissed);

    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('sales-data');
        const parsed = raw ? JSON.parse(raw) : null;
        const csv: string = parsed?.currentData || '';
        setDatasetRecords(csv.trim() ? parseCommerceCsv(csv).rows.length : 0);
      } catch {
        setDatasetRecords(0);
      }
    }
  }, [user, pathname]);

  useEffect(() => {
    document.title = `CommerceCast · ${pageTitle}`;
  }, [pageTitle]);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      setMounted(true);
      refreshNotifications();
    }, 0);
    window.addEventListener('commercecast:data-updated', refreshNotifications);
    window.addEventListener('commercecast:profile-updated', refreshNotifications);
    window.addEventListener('storage', refreshNotifications);
    window.addEventListener('online', refreshNotifications);
    window.addEventListener('offline', refreshNotifications);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('commercecast:data-updated', refreshNotifications);
      window.removeEventListener('commercecast:profile-updated', refreshNotifications);
      window.removeEventListener('storage', refreshNotifications);
      window.removeEventListener('online', refreshNotifications);
      window.removeEventListener('offline', refreshNotifications);
    };
  }, [refreshNotifications]);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-16 px-2 border-b border-sidebar-border/70 flex flex-row items-center justify-between overflow-hidden">
          {/* Expanded: Logo + Title on left, Trigger on right */}
          {/* Collapsed: Centered Logo icon that reveals Trigger on hover */}
          <div className="relative flex items-center min-w-0 group/brand h-8">
            <Link
              href="/dashboard"
              className="flex items-center gap-2.5 pl-1.5 text-sidebar-foreground transition-opacity duration-200 group-data-[collapsible=icon]:group-hover/brand:opacity-0"
            >
              <Logo className="h-5 w-5 text-primary shrink-0" />
              <span className="text-[15px] font-bold font-headline tracking-tight whitespace-nowrap overflow-hidden transition-[opacity,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] max-w-[160px] opacity-100 group-data-[collapsible=icon]:max-w-0 group-data-[collapsible=icon]:opacity-0">
                CommerceCast
              </span>
            </Link>
            {/* Collapsed-only hover trigger centered identically over the logo */}
            <SidebarTrigger className="pointer-events-none opacity-0 group-data-[collapsible=icon]:group-hover/brand:pointer-events-auto group-data-[collapsible=icon]:group-hover/brand:opacity-100 transition-opacity duration-200 flex absolute top-0 left-0 h-8 w-8 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" />
          </div>

          {/* Expanded-only trigger beside CommerceCast */}
          <SidebarTrigger className="h-8 w-8 shrink-0 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-[opacity,width] duration-200 group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:pointer-events-none overflow-hidden" />
        </SidebarHeader>

        <SidebarContent className="px-2 py-4">
          <SidebarMenu className="gap-1.5">
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={{ children: item.label }}
                  className="h-10 px-2 rounded-md font-medium transition-[width,height,padding,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
                >
                  <Link href={item.href}>
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                      {item.label}
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter className="p-2 border-t border-sidebar-border/70">
          <SidebarMenu className="gap-1">
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip={{ children: 'Settings' }}
                isActive={pathname === '/dashboard/settings'}
                className="h-10 px-2 rounded-md font-medium transition-[width,height,padding,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
              >
                <Link href="/dashboard/settings">
                  <Settings className="h-4 w-4 shrink-0" />
                  <span className="truncate transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                    Settings
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="bg-background text-foreground">
        <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border/70 bg-background/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <SidebarTrigger className="md:hidden h-8 w-8 rounded-md" />
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground truncate">
              <span className="font-medium text-foreground/80">Workspace</span>
              <span>·</span>
              <span className="truncate">{pageTitle}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Global Data Status Pill */}
            {mounted && (
              <Link
                href="/dashboard/data-sources"
                className="hidden sm:inline-flex items-center gap-1.5 h-8 rounded-md border border-border/60 bg-muted/30 px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                title="Manage data sources"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    datasetRecords > 0 ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {datasetRecords > 0
                    ? `Synced · ${datasetRecords.toLocaleString()} rows`
                    : 'No dataset'}
                </span>
              </Link>
            )}

            {/* Notification Panel */}
            <Popover open={notifOpen} onOpenChange={setNotifOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="relative h-8 w-8 rounded-md border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 sm:w-96 p-0 rounded-lg">
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border/60">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">Notifications</span>
                    <div className="flex items-center rounded-md border border-border/60 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setNotifFilter('all')}
                        className={`rounded-sm px-2 py-0.5 transition-colors ${
                          notifFilter === 'all'
                            ? 'bg-muted font-medium text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        All ({notifications.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifFilter('unread')}
                        className={`rounded-sm px-2 py-0.5 transition-colors ${
                          notifFilter === 'unread'
                            ? 'bg-muted font-medium text-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Unread ({unreadCount})
                      </button>
                    </div>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        markAllNotificationsRead(notifications);
                        refreshNotifications();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-border/50 max-h-80 overflow-y-auto">
                  {visibleNotifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-muted-foreground space-y-2">
                      <p>
                        {notifFilter === 'unread'
                          ? 'You are all caught up — no unread notifications.'
                          : 'No active notifications right now.'}
                      </p>
                      {dismissedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            resetDismissedNotifications();
                            refreshNotifications();
                          }}
                          className="text-[11px] font-medium text-primary hover:underline"
                        >
                          Restore {dismissedCount} dismissed
                        </button>
                      )}
                    </div>
                  ) : (
                    visibleNotifications.map((item) => (
                      <div
                        key={item.signature}
                        onClick={() => {
                          markNotificationRead(item.signature);
                          refreshNotifications();
                          setNotifOpen(false);
                          router.push(item.href);
                        }}
                        className={`group/notif px-4 py-3 text-xs cursor-pointer transition-colors hover:bg-muted/40 ${
                          item.unread ? 'bg-primary/[0.03]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`} />
                            <span className="font-medium text-foreground truncate">{item.title}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-muted-foreground">{item.category}</span>
                            <button
                              type="button"
                              aria-label={`Dismiss ${item.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                dismissNotification(item.signature);
                                refreshNotifications();
                              }}
                              className="rounded-sm p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover/notif:opacity-100"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 pl-4 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                {dismissedCount > 0 && visibleNotifications.length > 0 && (
                  <div className="flex items-center justify-between border-t border-border/60 px-4 py-2 text-[11px] text-muted-foreground">
                    <span>{dismissedCount} dismissed</span>
                    <button
                      type="button"
                      onClick={() => {
                        resetDismissedNotifications();
                        refreshNotifications();
                      }}
                      className="font-medium text-primary hover:underline"
                    >
                      Restore all
                    </button>
                  </div>
                )}
              </PopoverContent>
            </Popover>

            {/* Quick Header Theme Toggle */}
            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="h-8 w-8 rounded-md border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center"
                aria-label="Toggle theme"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-700 transition-transform hover:-rotate-12" />
                )}
              </button>
            )}
            <UserNav />
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
