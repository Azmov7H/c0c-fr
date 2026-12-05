// @vitest-environment jsdom
/**
 * WP4 — the Media Library reads real server rows. Every thumbnail candidate
 * is visible, generation uses the billable contract, and a review highlight is
 * never presented as a persisted primary selection.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

import type { MediaItem } from '@/features/media/services/media.service';
import type { Thumbnail } from '@/features/thumbnails/types';
import { render } from '../../../../../tests/helpers/workspace-intl';
import { MediaWorkspace } from './media-workspace';

const mocks = vi.hoisted(() => ({
    thumbnails: [] as Thumbnail[],
    media: [] as MediaItem[],
    generate: vi.fn(),
    regenerateThumbnail: vi.fn(),
    regenerateMedia: vi.fn(),
    createMedia: vi.fn(),
    deleteMedia: vi.fn(),
}));

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => ({ data: { data: [] } }),
}));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => ({ data: mocks.thumbnails, isLoading: false }),
    useRegenerateThumbnail: () => ({ mutate: mocks.regenerateThumbnail, isPending: false }),
    useGenerateThumbnail: () => ({ mutate: mocks.generate, isPending: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: mocks.media }, isLoading: false }),
    useMediaAllowance: () => ({
        data: {
            thumbnail: { used: 2, limit: 3 },
            images: { used: 2, limit: 3 },
        },
    }),
    useRegenerateMedia: () => ({ mutate: mocks.regenerateMedia, isPending: false }),
    useCreateMedia: () => ({ mutate: mocks.createMedia, isPending: false }),
    useDeleteMedia: () => ({ mutate: mocks.deleteMedia, isPending: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({ data: [], isLoading: false }),
    useGenerateAudio: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateAudioSuggestion: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/billing/hooks/use-billing', () => ({
    useBillingSummary: () => ({ data: undefined }),
    useCredits: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/features/images/components/image-picker', () => ({
    ImagePicker: ({ triggerLabel }: { triggerLabel: string }) => (
        <button type="button">{triggerLabel}</button>
    ),
}));

const thumbnail = (id: string, status: Thumbnail['status'], url?: string): Thumbnail =>
    ({
        id,
        projectId: 'p1',
        userId: 'u1',
        prompt: `concept ${id}`,
        stylePreset: 'cinematic',
        colorPalette: 'blue',
        dimensions: { width: 1280, height: 720 },
        imageUrl: url,
        status,
        isDeleted: false,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
    }) as Thumbnail;

const image = (id: string, slot: number): MediaItem =>
    ({
        _id: id,
        userId: 'u1',
        projectId: 'p1',
        title: `Scene ${slot + 1}`,
        category: 'image',
        source: 'generated',
        mimeType: 'image/jpeg',
        fileUrl: `https://res.cloudinary.com/c0c/${id}.jpg`,
        metadata: { slot },
        isPublic: true,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
    }) as MediaItem;

beforeEach(() => {
    mocks.thumbnails = [
        thumbnail('t1', 'completed', 'https://res.cloudinary.com/c0c/t1.jpg'),
        thumbnail('t2', 'generating'),
        thumbnail('t3', 'error'),
    ];
    mocks.media = [image('m1', 0), image('m2', 2)];
    mocks.generate.mockReset();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('WP4 media library', () => {
    it('shows every real candidate, honest states and no broken image source', () => {
        const { container } = render(<MediaWorkspace projectId="p1" />);

        expect(screen.getByText('3 candidate(s)')).toBeVisible();
        expect(screen.getByText('Completed')).toBeVisible();
        expect(screen.getByText('Generating')).toBeVisible();
        expect(screen.getByText('Failed')).toBeVisible();
        expect([...container.querySelectorAll('img')].every((node) => Boolean(node.getAttribute('src')))).toBe(
            true
        );
        expect(screen.queryByText(/saved primary|set as primary/i)).toBeNull();
    });

    it('generates through the billable hook and labels review selection as unsaved', () => {
        render(<MediaWorkspace projectId="p1" />);

        fireEvent.click(screen.getByRole('button', { name: 'Generate concept' }));
        expect(mocks.generate).toHaveBeenCalledWith({ projectId: 'p1' });
        expect(screen.getByText('2 of 3 thumbnail(s) used.')).toBeVisible();

        fireEvent.click(screen.getAllByRole('button', { name: 'Review candidate' })[0]!);
        expect(screen.getByText('Review selection (not saved)')).toBeVisible();
        expect(screen.getByText(/No primary thumbnail can be saved/i)).toBeVisible();
    });

    it('uses stored URLs and a horizontal carousel of real scene images', () => {
        const { container } = render(<MediaWorkspace projectId="p1" />);

        expect(screen.getByText('2 image(s)')).toBeVisible();
        const gallery = container.querySelector('#gallery');
        expect(gallery?.querySelector('.overflow-x-auto')).not.toBeNull();
        expect(gallery?.querySelectorAll('img')).toHaveLength(2);

        // Dec 5: export is metered in Preview, so the library no longer hands
        // out raw file downloads (that was the loophole he spotted).
        expect(screen.queryByRole('link', { name: 'Download' })).toBeNull();
        expect(gallery?.querySelectorAll('a[download]')).toHaveLength(0);
        expect(screen.queryByText('Slot 4')).toBeNull();
    });
});
