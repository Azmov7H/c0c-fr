// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture, renderJobFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const MP4_URL = 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4';

const mocks = vi.hoisted(() => ({
    download: vi.fn(),
    createObjectURL: vi.fn(() => 'blob:verified-mp4'),
    revokeObjectURL: vi.fn(),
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
                    mp4Url: 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4',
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

vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const renderPanel = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel
                detail={detailFixture({
                    advertisement: {
                        ...detailFixture().advertisement,
                        mp4Url: MP4_URL,
                        latestRenderJobId: 'job-1',
                    },
                    renderJobs: [],
                })}
                canEdit
            />
        </NextIntlClientProvider>
    );

beforeEach(() => {
    mocks.download.mockReset();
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

    it('shows an actionable error when the authenticated playback fetch fails', async () => {
        mocks.download.mockRejectedValue(new Error('download failed'));

        renderPanel();

        await waitFor(() =>
            expect(
                screen.getByText('The final MP4 could not be loaded for playback. Use Download MP4 instead.')
            ).toBeVisible()
        );
        expect(screen.queryByLabelText('Final MP4 preview')).toBeNull();
    });
});
