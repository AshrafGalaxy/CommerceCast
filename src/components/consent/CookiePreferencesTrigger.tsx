'use client';

import { Button } from '@/components/ui/button';
import { openCookiePreferences } from '@/lib/consent';
import { SlidersHorizontal } from 'lucide-react';

export function CookiePreferencesTrigger() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => openCookiePreferences()}
      className="rounded-md"
    >
      <SlidersHorizontal className="h-3.5 w-3.5" />
      Manage Cookie Preferences
    </Button>
  );
}
