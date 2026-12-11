// @vitest-environment jsdom
// A queued render that nothing has started yet must say who it is waiting for, and why. A render
// that is actually running must not show that line.
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { detailFixture, renderJobFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const state = vi.hoisted(() => ({ job: null as unknown }));

vi.mock('../services/advertisements.service', () => ({
    advertisementsService: {
        download: vi.fn(),
        downloadUrl: (id: string) => `/api/v1/advertisements/${encodeURIComponent(id)}/download`,
    },
}));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [state.job], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useSetTypeface: () => ({ isPending: false, mutate: vi.fn() }),
    useSetVideoStyle: () => ({ isPending: false, mutate: vi.fn() }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));

vi.mock('./render-cost-gate', () => ({ RenderCostGate: () => null }));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const WAITING_OFF =
    'Waiting for the render worker: automatic start is off on this deployment. Queued renders start within five minutes.';

const renderPanel = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel
                detail={detailFixture({
                    advertisement: { ...detailFixture().advertisement, latestRenderJobId: 'job-1' },
                    renderJobs: [],
                })}
                canEdit
            />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
});

describe('queued render state', () => {
    it('says it is waiting for the worker, with the reason, when dispatch is off', () => {
        state.job = renderJobFixture({
            status: 'queued',
            progress: { percent: 0, stage: 'queued', frame: 0, totalFrames: 0 },
            waiting: { for: 'render-worker', reason: 'dispatch-off', message: 'ignored: the panel localises' },
        });
        renderPanel();
        expect(screen.getByText(WAITING_OFF)).toBeTruthy();
    });

    it('says the last start attempt failed when dispatch failed', () => {
        state.job = renderJobFixture({
            status: 'queued',
            progress: { percent: 0, stage: 'queued', frame: 0, totalFrames: 0 },
            waiting: { for: 'render-worker', reason: 'dispatch-failed', message: 'ignored' },
        });
        renderPanel();
        expect(screen.getByText(/the last start attempt failed/)).toBeTruthy();
    });

    it('shows nothing about waiting once the render is running', () => {
        state.job = renderJobFixture({
            status: 'rendering',
            progress: { percent: 20, stage: 'capturing', frame: 3, totalFrames: 15 },
            waiting: null,
        });
        renderPanel();
        expect(screen.queryByText(/Waiting for the render worker/)).toBeNull();
    });
});
