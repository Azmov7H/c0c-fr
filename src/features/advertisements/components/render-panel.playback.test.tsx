// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture, renderJobFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const MP4_URL = 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4';
const MP4_URL_2 = 'https://res.cloudinary.com/example/video/upload/v1/ad-job-2.mp4';

const mocks = vi.hoisted(() => ({
    download: vi.fn(),
    createObjectURL: vi.fn(() => 'blob:verified-mp4'),
    revokeObjectURL: vi.fn(),
    jobMp4Url: vi.fn(
        () => 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4'
    ),
}));

vi.mock('../services/advertisements.service', () => ({
    advertisementsService: {
        download: mocks.download,
    },
}));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({
        data: [
            renderJobFixture({
                status: 'completed',
                progress: { percent: 100, stage: 'completed', frame: 15, totalFrames: 15 },
                output: {
                    mp4Url: mocks.jobMp4Url(),
                    sizeBytes: 12_345,
                    verification: {
                        source: 'cloudinary',
                        codec: 'h264',
                        localSha256: 'a'.repeat(64),
                        remoteSha256: 'a'.repeat(64),
                        finalUrl: 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4',
                        frameSamples: [],
                        remoteBytes: 12_345,
                    },
                },
                downloadUrl: null,
            }),
        ],
        error: null,
        refetch: vi.fn(),
    }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));

// Cost disclosure has its own tests (render-cost-gate.test.tsx); playback does not need billing queries.
vi.mock('./render-cost-gate', () => ({ RenderCostGate: () => null }));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const panel = (mp4Url: string) => (
    <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
        <RenderPanel
            detail={detailFixture({
                advertisement: {
                    ...detailFixture().advertisement,
                    mp4Url,
                    latestRenderJobId: 'job-1',
                },
                renderJobs: [],
            })}
            canEdit
        />
    </NextIntlClientProvider>
);

const renderPanel = () => render(panel(MP4_URL));

beforeEach(() => {
    mocks.download.mockReset();
    mocks.jobMp4Url.mockReturnValue(MP4_URL);
    mocks.createObjectURL.mockClear();
    mocks.revokeObjectURL.mockClear();
    vi.stubGlobal('URL', {
        ...URL,
        createObjectURL: mocks.createObjectURL,
        revokeObjectURL: mocks.revokeObjectURL,
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('final render playback', () => {
    it('plays the authenticated blob download instead of the bare Cloudinary URL', async () => {
        mocks.download.mockResolvedValue({
            blob: new Blob(['mp4'], { type: 'video/mp4' }),
            filename: 'ad-job-1.mp4',
        });

        renderPanel();

        await waitFor(() => expect(screen.getByLabelText('Final MP4 preview')).toBeVisible());
        expect(mocks.download).toHaveBeenCalledWith('ad-1');
        expect(mocks.createObjectURL).toHaveBeenCalledTimes(1);
        expect(screen.getByLabelText('Final MP4 preview')).toHaveAttribute('src', 'blob:verified-mp4');
        expect(document.body.innerHTML).not.toContain(MP4_URL);
    });

    it('plays when a render finishes a moment before the download route can serve it', async () => {
        mocks.download
            .mockRejectedValueOnce(new Error('409 RENDER_NOT_READY'))
            .mockResolvedValueOnce({
                blob: new Blob(['mp4'], { type: 'video/mp4' }),
                filename: 'ad-job-1.mp4',
            });

        renderPanel();

        await waitFor(() => expect(screen.getByLabelText('Final MP4 preview')).toBeVisible());
        // The first attempt lands before the route can serve the file; the retry gets it.
        expect(mocks.download).toHaveBeenCalledTimes(2);
        expect(
            screen.queryByText('The final MP4 could not be loaded for playback. Use Download MP4 instead.')
        ).toBeNull();
    });

    it('shows an actionable error only after every playback attempt fails', async () => {
        mocks.download.mockRejectedValue(new Error('download failed'));

        renderPanel();

        await waitFor(
            () =>
                expect(
                    screen.getByText('The final MP4 could not be loaded for playback. Use Download MP4 instead.')
                ).toBeVisible(),
            { timeout: 8_000 }
        );
        expect(mocks.download).toHaveBeenCalledTimes(3);
        expect(screen.queryByLabelText('Final MP4 preview')).toBeNull();
    });

    it('clears a previous playback failure when a new MP4 is available', async () => {
        mocks.download.mockRejectedValue(new Error('download failed'));

        const view = renderPanel();
        await waitFor(
            () =>
                expect(
                    screen.getByText('The final MP4 could not be loaded for playback. Use Download MP4 instead.')
                ).toBeVisible(),
            { timeout: 8_000 }
        );

        mocks.download.mockResolvedValue({
            blob: new Blob(['mp4-2'], { type: 'video/mp4' }),
            filename: 'ad-job-2.mp4',
        });
        mocks.jobMp4Url.mockReturnValue(MP4_URL_2);
        view.rerender(panel(MP4_URL_2));

        await waitFor(() => expect(screen.getByLabelText('Final MP4 preview')).toBeVisible());
        expect(
            screen.queryByText('The final MP4 could not be loaded for playback. Use Download MP4 instead.')
        ).toBeNull();
        expect(document.body.innerHTML).not.toContain(MP4_URL);
        expect(document.body.innerHTML).not.toContain(MP4_URL_2);
        // Three attempts for the first MP4, then one for the second.
        expect(mocks.download).toHaveBeenCalledTimes(4);
    });
});
