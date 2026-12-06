// @vitest-environment jsdom
/**
 * What a queued render is waiting for.
 *
 * The API answers a render start with the runner that will do the work: this deployment inside
 * the request, or the scheduled worker that drains the queue. "Queued" on its own was the whole
 * answer before, including on a deployment that cannot render in-request at all.
 */
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { detailFixture, renderJobFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';
import type { RenderStartResult } from '../types';

const mocks = vi.hoisted(() => ({
    start: {
        isPending: false,
        error: null as unknown,
        mutate: vi.fn(),
        data: undefined as RenderStartResult | undefined,
    },
}));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [renderJobFixture({ status: 'queued' })], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => mocks.start,
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));

vi.mock('../services/advertisements.service', () => ({
    advertisementsService: {
        download: vi.fn(),
        downloadUrl: (id: string) => `/api/v1/advertisements/${encodeURIComponent(id)}/download`,
    },
}));

vi.mock('./render-cost-gate', () => ({ RenderCostGate: () => null }));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const startResult = (runner: RenderStartResult['runner'], dispatch: RenderStartResult['dispatch']) =>
    ({
        job: renderJobFixture({ status: 'queued' }),
        reused: false,
        advertisementId: 'ad-1',
        projectId: 'project-1',
        runner,
        dispatch,
    }) as RenderStartResult;

const renderPanel = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detailFixture()} canEdit />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
    mocks.start.data = undefined;
});

describe('a queued render says what it is waiting for', () => {
    it('names the scheduled worker when nothing was dispatched', () => {
        mocks.start.data = startResult('worker', 'disabled');
        renderPanel();
        expect(screen.getByText(/Queued for the render worker, which checks the queue every few minutes/)).toBeTruthy();
    });

    it('says the worker has been started when the dispatch went out', () => {
        mocks.start.data = startResult('worker', 'dispatched');
        renderPanel();
        expect(screen.getByText('Queued. The render worker has been started.')).toBeTruthy();
    });

    it('says it is rendering here when this deployment runs the job itself', () => {
        mocks.start.data = startResult('in-request', 'dispatched');
        renderPanel();
        expect(screen.getByText('Rendering on this deployment now.')).toBeTruthy();
    });

    it('adds no note when the API did not say, so an older API shows the plain status', () => {
        renderPanel();
        expect(screen.queryByText(/render worker/)).toBeNull();
        expect(screen.queryByText('Rendering on this deployment now.')).toBeNull();
    });
});
