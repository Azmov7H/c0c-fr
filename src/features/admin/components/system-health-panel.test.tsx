// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdmin from '../../../../messages/en/admin.json';

vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

import { SystemHealthPanel } from './system-health-panel';
import {
    EMPTY_SYSTEM_HEALTH,
    type AdminSystemHealth,
} from '../services/system-health.admin.service';

const healthy: AdminSystemHealth = {
    ...EMPTY_SYSTEM_HEALTH,
    status: 'ok',
    checkedAt: '2026-12-05T09:00:00.000Z',
    instance: { startedAt: '2026-12-05T08:00:00.000Z', uptimeMs: 3_600_000, coldStartMs: 812 },
    dependencies: {
        database: { state: 'connected' },
        rateLimit: { driver: 'upstash', source: 'kv', configured: true },
        ai: {
            text: true,
            image: true,
            audio: true,
            video: false,
            primaryProvider: 'alibaba',
            fallbackProvider: 'nvidia',
            fallbackEnabled: true,
            fallbackConfigured: true,
            providers: {},
        },
        stripe: { configured: true },
        cloudinary: { configured: true },
        sentry: { configured: false },
    },
    queues: { asyncEnabled: true, queued: 2, processing: 1, failed24h: 3, completed24h: 40, staleProcessing: 0 },
    performance: {
        endpoints: [{ route: '/api/v1/projects/:id/preparation', p50: 120, p95: 480, p99: 900 }],
        llm: [{ model: 'qwen-max', calls: 12, errors: 1, p95: 2400 }],
    },
    alerts: [],
};

const renderPanel = (health: AdminSystemHealth = healthy) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <SystemHealthPanel health={health} />
        </NextIntlClientProvider>
    );

describe('SystemHealthPanel', () => {
    it('leads with the status and the dependency state', () => {
        renderPanel();

        expect(screen.getByText('ok')).toBeInTheDocument();
        expect(screen.getByText(/connected/)).toBeInTheDocument();
        expect(screen.getByText(/upstash/)).toBeInTheDocument();
    });

    it('shows the queue depth and the slowest endpoint', () => {
        renderPanel();

        expect(screen.getByText('Queued: 2')).toBeInTheDocument();
        expect(screen.getByText('Failed (24h): 3')).toBeInTheDocument();
        expect(screen.getByText('/api/v1/projects/:id/preparation')).toBeInTheDocument();
        expect(screen.getByText('qwen-max')).toBeInTheDocument();
    });

    it('says so plainly when nothing is wrong', () => {
        renderPanel();

        expect(screen.getByText('No alerts')).toBeInTheDocument();
    });

    it('names an alert and its threshold when one is raised', () => {
        renderPanel({
            ...healthy,
            status: 'degraded',
            alerts: [{ signal: 'stale_processing_job', severity: 'warning', threshold: '>15m' }],
        });

        expect(screen.getByText('degraded')).toBeInTheDocument();
        expect(screen.getByText('stale_processing_job')).toBeInTheDocument();
        expect(screen.getByText('>15m')).toBeInTheDocument();
    });
});
