// Shared cookie contract for the same-origin auth topology.
// Production uses the __Host- prefix (requires Secure + path=/).
// Development (over http://localhost) falls back to unprefixed names because
// __Host- mandates Secure, which the browser rejects on non-secure origins.
//
// CSRF (T09, documented deliberately): there is no CSRF token, by design.
// The browser only ever talks to this origin; mutations go through the BFF,
// and sameSite=lax blocks cross-site POSTs. If the topology ever changes
// (separate API origin, cross-site embed, third-party callback), this
// reasoning must be revisited as a conscious decision — not assumed to hold.

const IS_PROD = process.env.NODE_ENV === 'production';

export const SESSION_COOKIE = IS_PROD ? '__Host-auth_session' : 'auth_session';
export const REFRESH_COOKIE = IS_PROD ? '__Host-refresh_token' : 'refresh_token';

// The API's OAuth callback sets its own refresh cookie on this host, under its
// own name and (historically) its own path. The app adopts it on first load —
// see /api/auth/session — and has to clear it everywhere it may live, including
// the older /api/v1/auth scope that older deployments still write.
export const API_REFRESH_COOKIE = 'refreshToken';
export const API_REFRESH_COOKIE_PATHS = ['/', '/api/v1/auth'] as const;

// Session cookie lifetime tracks the refresh lifetime (AUTH-03), NOT the short
// access-token TTL. The 401->refresh interceptor is the single recovery path.
const DEFAULT_SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const SESSION_COOKIE_MAX_AGE = parseInt(
    process.env.SESSION_COOKIE_MAX_AGE || String(DEFAULT_SESSION_MAX_AGE_SECONDS),
    10
);

export interface AuthCookieOptions {
    maxAge: number;
    path?: string;
    httpOnly?: boolean;
}

export function authCookieOptions({ maxAge, path = '/', httpOnly = true }: AuthCookieOptions) {
    return {
        httpOnly,
        secure: IS_PROD,
        sameSite: 'lax' as const,
        path,
        maxAge,
    };
}

export function clearCookieOptions() {
    return {
        httpOnly: true,
        secure: IS_PROD,
        sameSite: 'lax' as const,
        path: '/',
        maxAge: 0,
    };
}
