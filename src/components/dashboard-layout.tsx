'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { useTheme } from '@/contexts/theme-context';
import { useState, useEffect } from 'react';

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

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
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
              className="flex items-center gap-2.5 text-sidebar-foreground hover:opacity-90 transition-opacity group-data-[collapsible=icon]:group-hover/brand:opacity-0"
            >
              <div className="p-1.5 rounded-xl border border-sidebar-border bg-sidebar shadow-sm shrink-0">
                <Logo className="h-5 w-5 text-primary" />
              </div>
              <span className="text-[15px] font-bold font-headline tracking-tight truncate group-data-[collapsible=icon]:hidden">
                CommerceCast
              </span>
            </Link>
            {/* Collapsed-only hover trigger overlaid on the logo */}
            <SidebarTrigger className="hidden group-data-[collapsible=icon]:group-hover/brand:flex absolute inset-0 m-auto h-8 w-8 items-center justify-center rounded-lg bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" />
          </div>

          {/* Expanded-only trigger beside CommerceCast */}
          <SidebarTrigger className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-sidebar-accent group-data-[collapsible=icon]:hidden" />
        </SidebarHeader>

        <SidebarContent className="px-3 py-4 group-data-[collapsible=icon]:px-2">
          <SidebarMenu className="gap-1.5 group-data-[collapsible=icon]:items-center">
            {navItems.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={{ children: item.label }}
                  className="h-10 px-3 rounded-xl font-medium transition-colors data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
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
                className="h-10 px-3 rounded-xl font-medium transition-colors data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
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
          <div className="flex items-center gap-3">
            <SidebarTrigger className="md:hidden h-8 w-8 rounded-lg" />
          </div>
          <div className="flex items-center gap-2.5">
            {/* Quick Header Theme Toggle */}
            {mounted && (
              <button
                type="button"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-xl border border-border/60 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-all flex items-center justify-center"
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
