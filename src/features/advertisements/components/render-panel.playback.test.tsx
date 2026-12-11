// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture, renderJobFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const MP4_URL = 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4';
const MP4_URL_2 = 'https://res.cloudinary.com/example/video/upload/v1/ad-job-2.mp4';
const PLAYBACK_SRC = '/api/v1/advertisements/ad-1/download';
const PLAYER_ERROR =
    'The final MP4 could not be loaded for playback. Use Download MP4 instead.';

const mocks = vi.hoisted(() => ({
    jobMp4Url: vi.fn(() => 'https://res.cloudinary.com/example/video/upload/v1/ad-job-1.mp4'),
}));

vi.mock('../services/advertisements.service', () => ({
    advertisementsService: {
        download: vi.fn(),
        downloadUrl: (id: string) => `/api/v1/advertisements/${encodeURIComponent(id)}/download`,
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
    useSetTypeface: () => ({ isPending: false, mutate: vi.fn() }),
    useSetVideoStyle: () => ({ isPending: false, mutate: vi.fn() }),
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
const player = () => screen.getByLabelText('Final MP4 preview');

beforeEach(() => {
    mocks.jobMp4Url.mockReturnValue(MP4_URL);
});

afterEach(() => {
    cleanup();
});

describe('final render playback', () => {
    it('streams the authenticated download route instead of the bare Cloudinary URL', () => {
        renderPanel();

        expect(player()).toHaveAttribute('src', PLAYBACK_SRC);
        expect(document.body.innerHTML).not.toContain(MP4_URL);
    });

    it('retries the playback source when the first attempt errors, then plays', async () => {
        renderPanel();

        fireEvent.error(player());

        await waitFor(() =>
            expect(screen.getByLabelText('Final MP4 preview')).toHaveAttribute(
                'src',
                `${PLAYBACK_SRC}?playback=1`
            )
        );
        expect(screen.queryByText(PLAYER_ERROR)).toBeNull();
    });

    it('shows an actionable error only after every attempt fails', async () => {
        renderPanel();

        for (const expected of [1, 2]) {
            fireEvent.error(player());
            await waitFor(
                () =>
                    expect(screen.getByLabelText('Final MP4 preview')).toHaveAttribute(
                        'src',
                        `${PLAYBACK_SRC}?playback=${expected}`
                    ),
                { timeout: 5_000 }
            );
        }
        fireEvent.error(player());

        await waitFor(() => expect(screen.getByText(PLAYER_ERROR)).toBeVisible());
        expect(screen.queryByLabelText('Final MP4 preview')).toBeNull();
    });

    it('clears a previous playback failure when a new MP4 is available', async () => {
        const view = renderPanel();

        for (const expected of [1, 2]) {
            fireEvent.error(player());
            await waitFor(
                () =>
                    expect(screen.getByLabelText('Final MP4 preview')).toHaveAttribute(
                        'src',
                        `${PLAYBACK_SRC}?playback=${expected}`
                    ),
                { timeout: 5_000 }
            );
        }
        fireEvent.error(player());
        await waitFor(() => expect(screen.getByText(PLAYER_ERROR)).toBeVisible());

        mocks.jobMp4Url.mockReturnValue(MP4_URL_2);
        view.rerender(panel(MP4_URL_2));

        await waitFor(() => expect(player()).toHaveAttribute('src', PLAYBACK_SRC));
        expect(screen.queryByText(PLAYER_ERROR)).toBeNull();
        expect(document.body.innerHTML).not.toContain(MP4_URL_2);
    });
});

describe('degraded photos on a finished render', () => {
    const degraded = {
        reasons: ['repeated-photo', 'topic-fallback'],
        repeatedPhoto: true,
        topicFallbackScenes: [2],
        weakScenes: [] as number[],
    };

    const renderDegraded = () =>
        render(
            <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
                <RenderPanel
                    detail={detailFixture({
                        advertisement: {
                            ...detailFixture().advertisement,
                            mp4Url: MP4_URL,
                            latestRenderJobId: 'job-1',
                            imageDegradation: degraded,
                        },
                        renderJobs: [],
                    })}
                    canEdit
                />
            </NextIntlClientProvider>
        );

    it('warns that the finished video has degraded photos', () => {
        renderDegraded();

        expect(screen.getByText(enAdvertisements.composition.degradedTitle)).toBeVisible();
        expect(screen.getByText(enAdvertisements.composition.degradedRepeated)).toBeVisible();
        expect(
            screen.getByText('1 scene(s) fell back to your project topic instead of a scene-specific search.')
        ).toBeVisible();
    });

    it('adds nothing to a clean set', () => {
        renderPanel();

        expect(screen.queryByText(enAdvertisements.composition.degradedTitle)).toBeNull();
    });
});
