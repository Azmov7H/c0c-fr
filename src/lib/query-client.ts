import { QueryClient } from '@tanstack/react-query';

import { ApiError } from './api-error';

/**
 * True when the API answered "you have used your quota".
 *
 * A rate-limited read is the one failure a retry can never fix: the counter
 * it tripped is still running, and the retry spends another hit of it. On a
 * page that refreshes while work is in flight, retrying every 429 is what
 * turns a brief limit into a page that cannot load at all.
 */
export function isRateLimitedError(error: unknown): boolean {
    if (!(error instanceof ApiError)) return false;
    return (
        error.status === 429 ||
        error.code === 'TOO_MANY_REQUESTS' ||
        error.code === 'RATE_LIMITED'
    );
}

/**
 * Shared defaults for every QueryClient instance.
 */
export function makeQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 5 * 60 * 1000,
                gcTime: 10 * 60 * 1000,
                // One retry covers a dropped connection or a cold-start hiccup;
                // a rate-limited response is never retried.
                retry: (failureCount: number, error: unknown) =>
                    !isRateLimitedError(error) && failureCount < 1,
                refetchOnWindowFocus: false,
            },
        },
    });
}

let browserQueryClient: QueryClient | undefined;

/**
 * One client per browser context; a fresh one per server render (a
 * module-level singleton shared across SSR requests would leak one user's
 * cached data into another's response).
 *
 * Exported so non-React code — the auth store's logout, notably — can clear
 * the cache without a hook. Signing out MUST clear it (T10 AC6): without it
 * the next user on a shared machine briefly sees the previous user's data
 * from cache.
 */
export function getQueryClient(): QueryClient {
    if (typeof window === 'undefined') return makeQueryClient();
    browserQueryClient ??= makeQueryClient();
    return browserQueryClient;
}
