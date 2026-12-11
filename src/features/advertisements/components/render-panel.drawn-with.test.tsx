// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: vi.fn() }),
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

const renderPanel = (detail = detailFixture({ renderJobs: [] })) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detail} canEdit />
        </NextIntlClientProvider>
    );

afterEach(cleanup);

describe('the style that actually drew the video', () => {
    it('says nothing when the render honoured the style', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.drawnWith = 'motion';
        renderPanel(detail);
        expect(screen.queryByText(/was drawn as/i)).toBeNull();
    });

    it('says what drew the video and why, when it is not the style that was chosen', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.drawnWith = 'motion';
        detail.advertisement.drawFallbackReason = 'the hybrid style has no usable scenes project (scenes: Required)';
        renderPanel(detail);
        const notice = screen.getByText(/was drawn as/i);
        expect(notice.textContent).toMatch(/slideshow of photographs and captions/);
        expect(notice.textContent).toMatch(/no usable scenes project/);
        expect(notice.textContent).toMatch(/Pick another style and render again/);
    });
});
