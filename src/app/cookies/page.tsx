import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { CookiePreferencesTrigger } from '@/components/consent/CookiePreferencesTrigger';

export const metadata: Metadata = {
  title: 'Cookie Policy',
  description: 'How CommerceCast uses essential cookies, local browser storage, and optional performance analytics.',
};

export default function CookiesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-border/60">
        <div className="container max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Logo className="w-5 h-5 text-primary" />
            <span className="text-[15px] font-bold font-headline tracking-tight">CommerceCast</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight font-headline">Cookie &amp; Storage Policy</h1>
            <p className="text-xs text-muted-foreground">Last updated: December 2026</p>
          </div>
          <CookiePreferencesTrigger />
        </div>

        <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">1. Essential Cookies</h2>
            <p>
              CommerceCast sets strictly necessary first-party cookies to keep your session and workspace UI functioning reliably:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs">
              <li>
                <code className="font-mono text-foreground">cc_auth</code> — Lightweight boolean flag used by edge routing to redirect signed-out visitors away from protected dashboard routes.
              </li>
              <li>
                <code className="font-mono text-foreground">sidebar_state</code> — Remembers whether the dashboard navigation sidebar is expanded or collapsed.
              </li>
              <li>
                <code className="font-mono text-foreground">cc_consent</code> — Stores your cookie &amp; analytics preference for 180 days.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">2. Browser-First Local Storage</h2>
            <p>
              Your uploaded sales datasets, forecast caches, cost inputs, currency settings, and saved promotions are stored locally in your browser under <code className="font-mono text-foreground">commercecast-*</code> keys so your data remains fast and private. You can clear them anytime from Settings.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-foreground">3. Optional Analytics &amp; Performance Telemetry</h2>
            <p>
              Only when you opt in, CommerceCast loads privacy-first Vercel Analytics and Speed Insights to measure Core Web Vitals (LCP, INP, CLS) and aggregate page navigation. We never sell data or load third-party advertising trackers.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
