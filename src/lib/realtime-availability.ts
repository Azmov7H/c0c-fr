/**
 * Whether this deployment can serve the realtime socket at all.
 *
 * `next.config.ts` rewrites `/api/v1/*` to the API, but a host that cannot hold
 * a persistent connection (or a deployment without the socket route) answers
 * the engine.io handshake with 404. That is not a transient failure: the hook's
 * backoff can never fix it, and every attempt costs a token fetch plus a
 * handshake. So the handshake URL is asked once per page load and the answer is
 * reused, which is also what keeps the "reconnecting" banner from appearing on
 * a host that will never connect (polling already covers those pages).
 */

/** Socket path shared with `useWebSocket`; the handshake probe uses the same route. */
export const SOCKET_PATH = '/api/v1/ws';

const PROBE_URL = `${SOCKET_PATH}?EIO=4&transport=polling`;

let routeAvailable: boolean | null = null;

/** Statuses that mean "this route does not exist here", not "try again later". */
const ABSENT_STATUSES = new Set([404, 410]);

export async function isRealtimeRouteAvailable(): Promise<boolean> {
    if (routeAvailable !== null) return routeAvailable;
    try {
        const res = await fetch(PROBE_URL, { cache: 'no-store' });
        routeAvailable = !ABSENT_STATUSES.has(res.status);
    } catch {
        // Offline or a blocked request is not proof the route is missing, so the
        // answer is not cached and the socket takes its normal retry path.
        return true;
    }
    return routeAvailable;
}

/** Test seam: the probe result is per page load, and a test is one page load each. */
export function resetRealtimeRouteAvailability(): void {
    routeAvailable = null;
}
