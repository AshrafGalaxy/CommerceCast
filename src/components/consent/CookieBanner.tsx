'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  CONSENT_UPDATED_EVENT,
  OPEN_COOKIE_PREFS_EVENT,
  getConsentPreferences,
  setConsentPreferences,
} from '@/lib/consent';

export function CookieBanner() {
  const [showBanner, setShowBanner] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const syncConsent = () => {
      const existing = getConsentPreferences();
      if (!existing) {
        setShowBanner(true);
        setAnalyticsEnabled(false);
      } else {
        setAnalyticsEnabled(existing.analytics);
      }
    };

    const initTimer = window.setTimeout(syncConsent, 0);

    const handleOpen = () => {
      const current = getConsentPreferences();
      setAnalyticsEnabled(current?.analytics ?? false);
      setIsModalOpen(true);
    };

    const handleUpdated = () => {
      const current = getConsentPreferences();
      if (current) {
        setAnalyticsEnabled(current.analytics);
        setShowBanner(false);
      }
    };

    window.addEventListener(OPEN_COOKIE_PREFS_EVENT, handleOpen);
    window.addEventListener(CONSENT_UPDATED_EVENT, handleUpdated);
    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener(OPEN_COOKIE_PREFS_EVENT, handleOpen);
      window.removeEventListener(CONSENT_UPDATED_EVENT, handleUpdated);
    };
  }, []);

  const handleAcceptAll = () => {
    setConsentPreferences(true);
    setAnalyticsEnabled(true);
    setShowBanner(false);
    setIsModalOpen(false);
  };

  const handleEssentialOnly = () => {
    setConsentPreferences(false);
    setAnalyticsEnabled(false);
    setShowBanner(false);
    setIsModalOpen(false);
  };

  const handleSaveCustom = () => {
    setConsentPreferences(analyticsEnabled);
    setShowBanner(false);
    setIsModalOpen(false);
  };

  return (
    <>
      {showBanner && !isModalOpen && (
        <aside
          aria-label="Cookie consent"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md rounded-lg border border-border/80 bg-card/95 p-4 shadow-lg backdrop-blur-md"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
              <Cookie className="h-4 w-4" />
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">Cookies &amp; Privacy</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  We use essential cookies for sign-in and workspace state. Optional analytics help us measure Core Web Vitals.{' '}
                  <Link href="/cookies" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
                    Cookie Policy
                  </Link>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={handleAcceptAll} className="h-8 rounded-md text-xs">
                  Accept All
                </Button>
                <Button size="sm" variant="outline" onClick={handleEssentialOnly} className="h-8 rounded-md text-xs">
                  Essential Only
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsModalOpen(true)}
                  className="h-8 rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Customize
                </Button>
              </div>
            </div>
          </div>
        </aside>
      )}

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[480px] rounded-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                <ShieldCheck className="h-4 w-4" />
              </span>
              Cookie &amp; Telemetry Preferences
            </DialogTitle>
            <DialogDescription className="text-xs">
              Control which cookies and performance diagnostics are active in your browser.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="flex items-start justify-between gap-4 rounded-md border border-border/70 bg-muted/25 p-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Essential Cookies &amp; Storage</p>
                <p className="text-xs text-muted-foreground">
                  Required for authentication routing (<code className="font-mono">cc_auth</code>), sidebar layout, and your local workspace datasets. Always active.
                </p>
              </div>
              <Switch checked disabled aria-label="Essential cookies always active" />
            </div>

            <div className="flex items-start justify-between gap-4 rounded-md border border-border/70 p-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">Analytics &amp; Performance</p>
                <p className="text-xs text-muted-foreground">
                  Privacy-friendly page view counts and Core Web Vitals (LCP, INP, CLS) to monitor app responsiveness. No ad tracking.
                </p>
              </div>
              <Switch
                checked={analyticsEnabled}
                onCheckedChange={setAnalyticsEnabled}
                aria-label="Toggle analytics and performance cookies"
              />
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <Link
              href="/cookies"
              onClick={() => setIsModalOpen(false)}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Read Cookie Policy
            </Link>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleSaveCustom} className="rounded-md">
                Save Preferences
              </Button>
              <Button type="button" size="sm" onClick={handleAcceptAll} className="rounded-md">
                Accept All
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
