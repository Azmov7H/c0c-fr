// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { isRealtimeRouteAvailable, resetRealtimeRouteAvailability, SOCKET_PATH } from './realtime-availability';

/**
 * The probe is the difference between "retry until the session gives up" and
 * "this host has no socket route, stop now": a 404 must be remembered, and a
 * network failure must not be mistaken for absence.
 */
function stubProbe(status: number) {
    const fetchMock = vi.fn(async () => new Response('{}', { status }));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

afterEach(() => {
    vi.unstubAllGlobals();
    resetRealtimeRouteAvailability();
});

describe('isRealtimeRouteAvailable', () => {
    it('probes the socket route once and reports a 404 as unavailable', async () => {
        const fetchMock = stubProbe(404);
        await expect(isRealtimeRouteAvailable()).resolves.toBe(false);
        await expect(isRealtimeRouteAvailable()).resolves.toBe(false);
        expect(fetchMock).toHaveBeenCalledTimes(1); // cached for the page load
        expect(fetchMock).toHaveBeenCalledWith(`${SOCKET_PATH}?EIO=4&transport=polling`, {
            cache: 'no-store',
        });
    });

    it('treats an engine.io error status as "the route exists"', async () => {
        stubProbe(400); // a real handshake rejects a bare probe; that is not absence
        await expect(isRealtimeRouteAvailable()).resolves.toBe(true);
    });

    it('does not cache a network failure, so a later attempt can still connect', async () => {
        const offline = vi.fn(async () => {
            throw new Error('offline');
        });
        vi.stubGlobal('fetch', offline);
        await expect(isRealtimeRouteAvailable()).resolves.toBe(true);
        expect(offline).toHaveBeenCalledTimes(1);

        const online = stubProbe(404);
        await expect(isRealtimeRouteAvailable()).resolves.toBe(false); // probed again
        expect(online).toHaveBeenCalledTimes(1);
    });
});
