// @vitest-environment jsdom
/**
 * AR-033 / WP4 — the Media destination keeps real audio records readable,
 * but playback, volume and generation are owned by the Audio destination.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { MediaWorkspace } from './media-workspace';
import enMedia from '../../../../../messages/en/media.json';

const mocks = vi.hoisted(() => ({
    audio: [] as Array<Record<string, unknown>>,
    createMedia: vi.fn(),
    deleteMedia: vi.fn(),
    regenerateMedia: vi.fn(),
}));

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => ({ data: { data: [] } }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: [] }, isLoading: false }),
    useMediaAllowance: () => ({ data: { thumbnail: { used: 0, limit: null }, images: { used: 0, limit: null } } }),
    useRegenerateMedia: () => ({ mutate: mocks.regenerateMedia, isPending: false }),
    useCreateMedia: () => ({ mutate: mocks.createMedia, isPending: false }),
    useDeleteMedia: () => ({ mutate: mocks.deleteMedia, isPending: false }),
}));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => ({ data: [], isLoading: false }),
    useRegenerateThumbnail: () => ({ mutate: vi.fn(), isPending: false }),
    useGenerateThumbnail: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({ data: mocks.audio, isLoading: false }),
}));
vi.mock('@/features/billing/hooks/use-billing', () => ({
    useBillingSummary: () => ({ data: undefined }),
    useCredits: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }),
}));

const renderWorkspace = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ media: enMedia }}>
            <QueryClientProvider client={new QueryClient()}>
                <MediaWorkspace projectId="p1" />
            </QueryClientProvider>
        </NextIntlClientProvider>
    );

const row = (overrides: object = {}) =>
    ({
        id: 'a1',
        projectId: 'p1',
        userId: 'u1',
        assetType: 'narration',
        mood: 'neutral',
        musicType: '',
        tracks: [],
        sfxSuggestions: [],
        timelinePlacements: [],
        analysisConfidence: 1,
        status: 'completed',
        fileUrl: 'https://dashscope-intl.aliyuncs.com/n.mp3',
        durationSeconds: 30,
        format: 'mp3',
        source: 'generated',
        isCurrent: true,
        isDeleted: false,
        volume: 1,
        enabled: true,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
        ...overrides,
    }) as never;

describe('MediaWorkspace audio records (WP4)', () => {
    it('splits narration / music / sfx into separate read-only panels', () => {
        mocks.audio = [
            row({ id: 'n1', assetType: 'narration' }),
            row({ id: 'm1', assetType: 'music', fileUrl: undefined }),
            row({ id: 's1', assetType: 'sfx', fileUrl: undefined }),
        ];
        renderWorkspace();
        expect(screen.getByText('Narration')).toBeTruthy();
        expect(screen.getByText('Music')).toBeTruthy();
        expect(screen.getByText('Sound effects')).toBeTruthy();
        expect(screen.getAllByText('1 record(s)')).toHaveLength(3);
        expect(screen.queryByLabelText(/Volume/)).toBeNull();
        expect(screen.queryByLabelText(/Enable/)).toBeNull();
        expect(screen.getAllByText('Playback and generation live in Audio.')).toHaveLength(3);
        // Dec 5: the Sound Mail panel is gone - he does not use voice messages.
        expect(screen.queryByText('Sound Mail')).toBeNull();
        mocks.audio = [];
    });

    it('legacy combined row shows under narration with an upgrade note', () => {
        mocks.audio = [row({ id: 'legacy1', assetType: undefined })];
        renderWorkspace();
        expect(screen.getByText('Narration')).toBeTruthy();
        expect(screen.getByText(/regenerating in Audio splits it/)).toBeTruthy();
        mocks.audio = [];
    });

    it('does not duplicate audio players or generation buttons in Media', () => {
        mocks.audio = [row({ id: 'n1' })];
        const { container } = renderWorkspace();
        expect(container.querySelector('audio')).toBeNull();
        expect(screen.queryByRole('button', { name: /Regenerate$/ })).toBeNull();
        expect(screen.getByRole('button', { name: 'Generate concept' })).toBeTruthy();
        mocks.audio = [];
    });
});
