'use server';

import { jsonRecordsToCsv, parseCommerceCsv } from '@/lib/csv-parser';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB cap

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1'
  ) {
    return true;
  }

  // Block private IPv4 ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }

  return false;
}

export async function fetchRemoteDataset({
  url,
  format,
}: {
  url: string;
  format: 'csv' | 'json';
}): Promise<{ ok: true; csvText: string; recordCount: number } | { ok: false; error: string }> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url.trim());
  } catch {
    return { ok: false, error: 'Enter a valid https:// URL.' };
  }

  if (parsedUrl.protocol !== 'https:') {
    return { ok: false, error: 'Only secure https:// URLs are allowed.' };
  }

  if (isBlockedHostname(parsedUrl.hostname)) {
    return { ok: false, error: 'Local or private network URLs cannot be fetched.' };
  }

  try {
    const response = await fetch(parsedUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
      headers: {
        Accept: format === 'json' ? 'application/json' : 'text/csv, text/plain, */*',
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Remote server returned HTTP ${response.status}. Check that the link is publicly accessible.`,
      };
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > MAX_BYTES) {
      return { ok: false, error: 'Remote dataset exceeds the 5 MB limit.' };
    }

    const rawText = await response.text();
    if (rawText.length > MAX_BYTES) {
      return { ok: false, error: 'Remote dataset exceeds the 5 MB limit.' };
    }

    let csvText = rawText;
    if (format === 'json') {
      let jsonPayload: unknown;
      try {
        jsonPayload = JSON.parse(rawText);
      } catch {
        return { ok: false, error: 'The endpoint did not return valid JSON.' };
      }

      const records = Array.isArray(jsonPayload)
        ? jsonPayload
        : jsonPayload && typeof jsonPayload === 'object'
          ? (['data', 'rows', 'items', 'records', 'orders']
              .map((k) => (jsonPayload as Record<string, unknown>)[k])
              .find((v) => Array.isArray(v)) as unknown[] | undefined)
          : undefined;

      if (!records || records.length === 0) {
        return {
          ok: false,
          error: 'JSON response must be an array of objects or contain a data/rows/items array.',
        };
      }

      const objectRows = records.filter(
        (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item))
      );
      csvText = jsonRecordsToCsv(objectRows);
    }

    const parsed = parseCommerceCsv(csvText);
    if (parsed.missingRequired.length > 0) {
      return {
        ok: false,
        error: `Missing required columns: ${parsed.missingRequired.join(', ')}.`,
      };
    }
    if (parsed.rows.length === 0) {
      return {
        ok: false,
        error: 'No valid rows with recognizable dates were found in that source.',
      };
    }

    return { ok: true, csvText, recordCount: parsed.rows.length };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return {
      ok: false,
      error: isTimeout
        ? 'The remote request timed out after 10 seconds.'
        : 'Could not reach that URL. Verify the address and public sharing settings.',
    };
  }
}
