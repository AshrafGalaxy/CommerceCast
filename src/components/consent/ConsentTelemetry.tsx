'use client';

import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { CONSENT_UPDATED_EVENT, getConsentPreferences } from '@/lib/consent';

export function ConsentTelemetry() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const syncConsent = () => {
      const prefs = getConsentPreferences();
      setEnabled(Boolean(prefs?.analytics));
    };

    const timer = window.setTimeout(syncConsent, 0);
    window.addEventListener(CONSENT_UPDATED_EVENT, syncConsent);
    window.addEventListener('storage', syncConsent);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(CONSENT_UPDATED_EVENT, syncConsent);
      window.removeEventListener('storage', syncConsent);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
