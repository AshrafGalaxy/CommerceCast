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
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useTheme } from '@/contexts/theme-context';
import { useState, useEffect } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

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
  { href: '/dashboard/data-sources', icon: Database, label: 'Data Sources' },
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/dashboard/forecasting', icon: AreaChart, label: 'Forecasting' },
  { href: '/dashboard/promotions', icon: Gift, label: 'Promotions' },
  { href: '/dashboard/inventory', icon: Package, label: 'Inventory' },
  { href: '/dashboard/comparison', icon: Scale, label: 'Comparison' },
  { href: '/dashboard/reports', icon: FileText, label: 'Reports' },
];

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Executive Dashboard',
  '/dashboard/data-sources': 'Data Sources',
  '/dashboard/forecasting': 'AI Forecasting',
  '/dashboard/promotions': 'Promotions',
  '/dashboard/inventory': 'Inventory',
  '/dashboard/comparison': 'Sales Comparison',
  '/dashboard/reports': 'Reports',
  '/dashboard/profile': 'Business Profile',
  '/dashboard/settings': 'Settings',
};

type NotificationItem = {
  id: string;
  title: string;
  desc: string;
  time: string;
  href: string;
  unread: boolean;
};

function computeDatasetNotifications(): NotificationItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem('sales-data');
    const parsed = raw ? JSON.parse(raw) : null;
    const csv: string = parsed?.currentData || '';

    if (!csv.trim()) {
      return [
        {
          id: 'no-data',
          title: 'No dataset uploaded',
          desc: 'Upload a CSV or load the 60-day demo store dataset to see live alerts.',
          time: 'Action',
          href: '/dashboard/data-sources',
          unread: true,
        },
      ];
    }

    const lines = csv.trim().split('\n').filter((l) => l.trim());
    const headerIdx = lines[0].toLowerCase().includes('company') && !lines[0].includes(',') ? 1 : 0;
    if (lines.length <= headerIdx + 1) return [];

    const headers = lines[headerIdx].split(',').map((h) => h.trim().toLowerCase());
    const prodIdx = headers.findIndex((h) => h === 'product_id' || h === 'product id');
    const stockIdx = headers.findIndex((h) => h === 'stock_level' || h === 'stock level' || h === 'stock');
    const reorderIdx = headers.findIndex((h) => h === 'reorder_point' || h === 'reorder point');

    const latestStock = new Map<string, { stock: number; reorder: number }>();
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      const pid = prodIdx >= 0 ? cols[prodIdx]?.trim() : '';
      const stock = stockIdx >= 0 ? parseFloat(cols[stockIdx]) : NaN;
      const reorder = reorderIdx >= 0 ? parseFloat(cols[reorderIdx]) : NaN;
      if (pid && !Number.isNaN(stock)) {
        latestStock.set(pid, {
          stock,
          reorder: Number.isNaN(reorder) ? 30 : reorder,
        });
      }
    }

    const lowStock: string[] = [];
    const overStock: string[] = [];
    latestStock.forEach((v, pid) => {
      if (v.stock <= v.reorder) lowStock.push(pid);
      else if (v.stock > v.reorder * 4) overStock.push(pid);
    });

    const items: NotificationItem[] = [];
    if (lowStock.length > 0) {
      items.push({
        id: 'low-stock',
        title: `${lowStock.length} SKU${lowStock.length > 1 ? 's' : ''} below reorder point`,
        desc: `Restock recommended for ${lowStock.slice(0, 3).join(', ')}.`,
        time: 'Inventory',
        href: '/dashboard/inventory',
        unread: true,
      });
    }
    if (overStock.length > 0) {
      items.push({
        id: 'overstock',
        title: `${overStock.length} overstocked SKU${overStock.length > 1 ? 's' : ''}`,
        desc: `Consider running a promotion on ${overStock.slice(0, 3).join(', ')}.`,
        time: 'Promotions',
        href: '/dashboard/promotions',
        unread: true,
      });
    }
    items.push({
      id: 'dataset-ready',
      title: 'Dataset synced',
      desc: `${lines.length - headerIdx - 1} records ready for forecasting.`,
      time: 'Live',
      href: '/dashboard/forecasting',
      unread: false,
    });
    return items;
  } catch {
    return [];
  }
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const pageTitle = PAGE_TITLES[pathname] ?? 'Dashboard';
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  useEffect(() => {
    setMounted(true);
    const refresh = () => setNotifications(computeDatasetNotifications());
    refresh();
    window.addEventListener('commercecast:data-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('commercecast:data-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-16 px-4 border-b border-sidebar-border/70 flex flex-row items-center justify-between group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
          {/* Expanded: Logo + Title on left, Trigger on right */}
          {/* Collapsed: Centered Logo icon that reveals Trigger on hover */}
          <div className="relative flex items-center gap-2.5 min-w-0 group/brand group-data-[collapsible=icon]:justify-center">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-sidebar-foreground group-data-[collapsible=icon]:group-hover/brand:opacity-0"
            >
              <Logo className="h-5 w-5 text-primary shrink-0" />
              <span className="text-[15px] font-bold font-headline tracking-tight truncate group-data-[collapsible=icon]:hidden">
                CommerceCast
              </span>
            </Link>
            {/* Collapsed-only hover trigger overlaid on the logo */}
            <SidebarTrigger className="hidden group-data-[collapsible=icon]:group-hover/brand:flex absolute inset-0 m-auto h-8 w-8 items-center justify-center rounded-md bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" />
          </div>

          {/* Expanded-only trigger beside CommerceCast */}
          <SidebarTrigger className="h-8 w-8 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent group-data-[collapsible=icon]:hidden" />
        </SidebarHeader>

        <SidebarContent className="px-3 py-4 group-data-[collapsible=icon]:px-2">
          <SidebarMenu className="gap-1.5 group-data-[collapsible=icon]:items-center">
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={{ children: item.label }}
                  className="h-10 px-3 rounded-md font-medium transition-colors data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
                >
                  <Link href={item.href}>
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter className="p-3 border-t border-sidebar-border/70 group-data-[collapsible=icon]:px-2 group-data-[collapsible=icon]:py-3">
          <SidebarMenu className="gap-1 group-data-[collapsible=icon]:items-center">
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip={{ children: 'Settings' }}
                isActive={pathname === '/dashboard/settings'}
                className="h-10 px-3 rounded-md font-medium transition-colors data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
              >
                <Link href="/dashboard/settings">
                  <Settings className="h-4 w-4 shrink-0" />
                  <span>Settings</span>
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
            <span className="text-sm font-semibold text-foreground truncate">
              {pageTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Notification Panel */}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="relative h-8 w-8 rounded-md border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0 rounded-lg">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
                  <span className="text-xs font-semibold">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-border/50 max-h-72 overflow-y-auto">
                  {notifications.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((n) => (n.id === item.id ? { ...n, unread: false } : n))
                        );
                        router.push(item.href);
                      }}
                      className={`px-4 py-3 text-xs cursor-pointer transition-colors hover:bg-muted/40 ${
                        item.unread ? 'bg-primary/[0.03]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">{item.title}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{item.time}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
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
