export type ConsentPreferences = {
  essential: true;
  analytics: boolean;
  updatedAt: string;
};

export const CONSENT_COOKIE_NAME = 'cc_consent';
export const CONSENT_STORAGE_KEY = 'commercecast-cookie-consent';
export const CONSENT_UPDATED_EVENT = 'commercecast:consent-updated';
export const OPEN_COOKIE_PREFS_EVENT = 'commercecast:open-cookie-preferences';

const SIX_MONTHS_SECONDS = 60 * 60 * 24 * 180;

function parseConsentJson(raw: string | null | undefined): ConsentPreferences | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    if (typeof parsed.analytics === 'boolean') {
      return {
        essential: true,
        analytics: parsed.analytics,
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getConsentPreferences(): ConsentPreferences | null {
  if (typeof window === 'undefined') return null;

  const cookieMatch = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${CONSENT_COOKIE_NAME}=`));
  if (cookieMatch) {
    const val = decodeURIComponent(cookieMatch.split('=').slice(1).join('='));
    const parsed = parseConsentJson(val);
    if (parsed) return parsed;
  }

  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return parseConsentJson(stored);
  } catch {
    return null;
  }
}

export function setConsentPreferences(analytics: boolean): ConsentPreferences {
  const prefs: ConsentPreferences = {
    essential: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    const serialized = JSON.stringify(prefs);
    document.cookie = `${CONSENT_COOKIE_NAME}=${encodeURIComponent(serialized)}; path=/; max-age=${SIX_MONTHS_SECONDS}; SameSite=Lax`;
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota / private mode restrictions
    }
    window.dispatchEvent(new CustomEvent(CONSENT_UPDATED_EVENT, { detail: prefs }));
  }

  return prefs;
}

export function openCookiePreferences(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_COOKIE_PREFS_EVENT));
  }
}
