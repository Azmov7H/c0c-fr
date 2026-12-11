// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const startMutate = vi.hoisted(() => vi.fn());

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: startMutate }),
    useSetTypeface: () => ({ isPending: false, mutate: vi.fn() }),
    useSetVideoStyle: () => ({ isPending: false, mutate: vi.fn() }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('./render-cost-gate', () => ({
    RenderCostGate: ({ label }: { label: string }) => <button>{label}</button>,
}));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const renderWith = (status: 'queued' | 'running' | 'done' | null) => {
    const detail = detailFixture({ renderJobs: [] });
    detail.advertisement.alignment = status
        ? {
              status,
              progress: status === 'running' ? { done: 1, windows: 2, elapsedMs: 30_000 } : null,
              failure: null,
              audioAssetId: 'a',
              startedAt: null,
              finishedAt: null,
          }
        : null;
    return render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detail} canEdit />
        </NextIntlClientProvider>
    );
};

afterEach(() => {
    cleanup();
    startMutate.mockClear();
});

describe('the draw-now control', () => {
    it('is offered only while a measurement is actually running', () => {
        renderWith('running');

        expect(screen.getByRole('button', { name: /draw now without waiting/i })).toBeInTheDocument();
    });

    it('is absent while the measurement is only queued, so start render is never ambiguous', () => {
        renderWith('queued');

        expect(screen.queryByRole('button', { name: /draw now without waiting/i })).not.toBeInTheDocument();
    });

    it('is absent once the measurement is done', () => {
        renderWith('done');

        expect(screen.queryByRole('button', { name: /draw now without waiting/i })).not.toBeInTheDocument();
    });

    it('is absent on an ad with no measurement at all', () => {
        renderWith(null);

        expect(screen.queryByRole('button', { name: /draw now without waiting/i })).not.toBeInTheDocument();
    });
});
