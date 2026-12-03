import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function normalizeGoogleClientId(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed || !trimmed.includes('.apps.googleusercontent.com')) {
    return null;
  }
  return trimmed;
}

/**
 * Runtime public configuration endpoint for the browser.
 * Reads runtime env vars on the Next.js server (avoiding Docker build-arg staleness)
 * and falls back to Identity Service's public /api/v1/auth/google/config endpoint
 * so the frontend always uses the exact same Google OAuth Client ID as the backend.
 */
export async function GET() {
  let googleClientId = normalizeGoogleClientId(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID
  );

  if (!googleClientId) {
    const gatewayUrl = (
      process.env.API_GATEWAY_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_GATEWAY_URL ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      ''
    ).replace(/\/$/, '');

    if (gatewayUrl) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(`${gatewayUrl}/api/v1/auth/google/config`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = (await res.json()) as { clientId?: string | null };
          googleClientId = normalizeGoogleClientId(data?.clientId);
        }
      } catch {
        // Fallback to null if gateway is unreachable during cold start
      }
    }
  }

  return NextResponse.json(
    { googleClientId },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  );
}
