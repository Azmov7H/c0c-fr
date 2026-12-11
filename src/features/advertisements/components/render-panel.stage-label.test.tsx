// @vitest-environment jsdom
// The progress line is Arabic prose. `progress.stage` arrives as a wire word, and a wire word in
// the middle of that sentence told him his render was "queued" in English while the card around it
// was Arabic. Every stage must render as the same Arabic the rest of the card uses.
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import arAdvertisements from '../../../../messages/ar/advertisements.json';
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
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'ar' }));

const renderPanel = () =>
    render(
        <NextIntlClientProvider locale="ar" messages={{ advertisements: arAdvertisements }}>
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

describe('progress stage in an Arabic card', () => {
    it('names the queued stage in Arabic, not the wire enum', () => {
        state.job = renderJobFixture({
            status: 'queued',
            progress: { percent: 0, stage: 'queued', frame: 0, totalFrames: 0 },
        });
        const { container } = renderPanel();
        const text = container.textContent ?? '';
        expect(text).toContain('في الطابور');
        expect(text).not.toContain('queued');
    });

    it('maps a worker step word to its Arabic label', () => {
        state.job = renderJobFixture({
            status: 'rendering',
            progress: { percent: 42, stage: 'frames', frame: 378, totalFrames: 900 },
        });
        const { container } = renderPanel();
        const text = container.textContent ?? '';
        expect(text).toContain('تصيير الإطارات');
        expect(text).not.toContain('frames');
    });

    it('says work is happening rather than printing a step it does not know', () => {
        state.job = renderJobFixture({
            status: 'rendering',
            progress: { percent: 5, stage: 'some-new-worker-step', frame: 1, totalFrames: 900 },
        });
        const { container } = renderPanel();
        const text = container.textContent ?? '';
        expect(text).toContain('قيد التنفيذ');
        expect(text).not.toContain('some-new-worker-step');
    });
});
