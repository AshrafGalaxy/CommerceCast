import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const mlBackendUrl = process.env.ML_BACKEND_URL?.trim();
  const deepCheck = request.nextUrl.searchParams.get('deep') === '1';

  let mlBackendStatus: 'configured' | 'unconfigured' | 'reachable' | 'unreachable' =
    mlBackendUrl ? 'configured' : 'unconfigured';

  if (deepCheck && mlBackendUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${mlBackendUrl.replace(/\/$/, '')}/health`, {
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timeout);
      mlBackendStatus = res.ok ? 'reachable' : 'unreachable';
    } catch {
      mlBackendStatus = 'unreachable';
    }
  }

  return NextResponse.json(
    {
      status: 'ok',
      service: 'commercecast-web',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      mlBackendConfigured: Boolean(mlBackendUrl),
      mlBackendStatus,
    },
    { status: 200 }
  );
}
