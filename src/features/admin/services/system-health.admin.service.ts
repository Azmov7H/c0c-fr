/**
 * Admin system health (c0c-bake `GET /admin/system-health`).
 *
 * One read that answers "is the platform healthy right now": database and
 * rate-limit state, which AI capabilities are configured, how the generation
 * queues look over the last 24 hours, and the slowest endpoints. The backend
 * returns capabilities only — never keys, hostnames or DSNs.
 */

export interface AdminSystemHealth {
    status: 'ok' | 'degraded';
    checkedAt: string;
    instance: { startedAt: string; uptimeMs: number; coldStartMs: number | null };
    dependencies: {
        database: { state: string };
        rateLimit: { driver: string; source: string | null; configured: boolean };
        ai: {
            text: boolean;
            image: boolean;
            audio: boolean;
            video: boolean;
            primaryProvider: string;
            fallbackProvider: string | null;
            fallbackEnabled: boolean;
            fallbackConfigured: boolean;
            providers: Record<string, { configured: boolean }>;
        };
        stripe: { configured: boolean };
        cloudinary: { configured: boolean };
        sentry: { configured: boolean };
    };
    queues: {
        asyncEnabled: boolean;
        queued: number;
        processing: number;
        failed24h: number;
        completed24h: number;
        staleProcessing: number;
    };
    performance: {
        endpoints: Array<{ route: string; p50: number; p95: number; p99: number }>;
        llm: Array<{ model: string; calls: number; errors: number; p95: number }>;
    };
    alerts: Array<{ signal: string; severity: string; threshold: string }>;
}

export const EMPTY_SYSTEM_HEALTH: AdminSystemHealth = {
    status: 'degraded',
    checkedAt: new Date(0).toISOString(),
    instance: { startedAt: new Date(0).toISOString(), uptimeMs: 0, coldStartMs: null },
    dependencies: {
        database: { state: 'unknown' },
        rateLimit: { driver: 'unknown', source: null, configured: false },
        ai: {
            text: false,
            image: false,
            audio: false,
            video: false,
            primaryProvider: 'unknown',
            fallbackProvider: null,
            fallbackEnabled: false,
            fallbackConfigured: false,
            providers: {},
        },
        stripe: { configured: false },
        cloudinary: { configured: false },
        sentry: { configured: false },
    },
    queues: {
        asyncEnabled: false,
        queued: 0,
        processing: 0,
        failed24h: 0,
        completed24h: 0,
        staleProcessing: 0,
    },
    performance: { endpoints: [], llm: [] },
    alerts: [],
};
