import { NextRequest, NextResponse } from 'next/server';
import { SERVER_API_URL } from '@/services/server-api';
import { SESSION_COOKIE, REFRESH_COOKIE, API_REFRESH_COOKIE, API_REFRESH_COOKIE_PATHS, clearCookieOptions } from '@/lib/auth-cookies';
import { enforceAuthBodyLimit, methodNotAllowed } from '@/lib/route-guards';

const REVOCATION_TIMEOUT_MS = 2000;

export function GET() {
  return methodNotAllowed(['POST']);
}

export async function POST(request: NextRequest) {
  const tooLarge = enforceAuthBodyLimit(request);
  if (tooLarge) return tooLarge;

  const sessionCookie = request.cookies.get(SESSION_COOKIE);

  // Best-effort revocation of the backend refresh family. Always clear local
  // cookies regardless of the outcome (idempotent; safe with backend down).
  if (sessionCookie?.value) {
    try {
      await Promise.race([
        fetch(`${SERVER_API_URL}/api/v1/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionCookie.value}` },
        }),
        new Promise((resolve) => setTimeout(resolve, REVOCATION_TIMEOUT_MS)),
      ]);
    } catch {
      // Ignore network errors — local session must still be cleared.
    }
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, '', clearCookieOptions());
  res.cookies.set(REFRESH_COOKIE, '', clearCookieOptions());
  // An OAuth sign-in leaves the API's own refresh cookie behind; leaving it
  // would make the next page load sign the visitor straight back in.
  for (const path of API_REFRESH_COOKIE_PATHS) {
    res.cookies.set(API_REFRESH_COOKIE, '', { ...clearCookieOptions(), path });
  }
  return res;
}
