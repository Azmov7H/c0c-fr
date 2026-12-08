import { describe, expect, it } from 'vitest';

import { ApiError } from './api-error';
import { getQueryClient, isRateLimitedError, makeQueryClient } from './query-client';

/**
 * T18 — the QueryClient boundary rule: the browser keeps ONE client (module
 * singleton), but every server render gets a FRESH one. A shared SSR
 * singleton would cache one user's prefetched data into another request's
 * React-Query dehydrated state — a cross-user leak (getQueryClient docs).
 */
describe('query-client', () => {
    it('makeQueryClient carries the shared defaults', () => {
        const client = makeQueryClient();
        const options = client.getDefaultOptions().queries as Record<string, unknown>;
        expect(options.staleTime).toBe(5 * 60 * 1000);
        expect(options.gcTime).toBe(10 * 60 * 1000);
        expect(typeof options.retry).toBe('function');
        expect(options.refetchOnWindowFocus).toBe(false);
    });

    it('retries a transient failure once and a rate-limited one never', () => {
        const client = makeQueryClient();
        const retry = client.getDefaultOptions().queries?.retry as (
            failureCount: number,
            error: unknown
        ) => boolean;

        const rateLimited = new ApiError({
            code: 'TOO_MANY_REQUESTS',
            message: 'Too many requests, please try again later.',
            status: 429,
        });

        expect(retry(0, new Error('network'))).toBe(true);
        expect(retry(1, new Error('network'))).toBe(false);
        // The counter is still running: a retry only spends another hit.
        expect(retry(0, rateLimited)).toBe(false);
        expect(isRateLimitedError(rateLimited)).toBe(true);
        expect(isRateLimitedError(new Error('network'))).toBe(false);
    });

    it('recognises a rate limit from the code alone, whatever the status says', () => {
        // The map checks status first, then two codes. A proxy that re-labels the
        // status must not turn a spent quota into a retry loop, so each operand
        // is exercised on its own.
        const byStatus = new ApiError({ code: 'WHATEVER', message: 'slow down', status: 429 });
        const byTooMany = new ApiError({ code: 'TOO_MANY_REQUESTS', message: 'slow down', status: 500 });
        const byRateLimited = new ApiError({ code: 'RATE_LIMITED', message: 'slow down', status: 500 });
        const unrelated = new ApiError({ code: 'UNEXPECTED_ERROR', message: 'boom', status: 500 });

        expect(isRateLimitedError(byStatus)).toBe(true);
        expect(isRateLimitedError(byTooMany)).toBe(true);
        expect(isRateLimitedError(byRateLimited)).toBe(true);
        expect(isRateLimitedError(unrelated)).toBe(false);

        const retry = makeQueryClient().getDefaultOptions().queries?.retry as (
            failureCount: number,
            error: unknown
        ) => boolean;
        // Code-only rate limits are refused too: the counter is still running.
        expect(retry(0, byRateLimited)).toBe(false);
    });

    it('on the server every call returns a FRESH client (no SSR request sharing)', () => {
        expect(typeof window).toBe('undefined'); // node project guard: this IS the SSR branch
        const a = getQueryClient();
        const b = getQueryClient();
        expect(a).not.toBe(b);
    });
});
