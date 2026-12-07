// @vitest-environment jsdom
/**
 * WP2 — the Assets overview is a set of compact, keyboard-reachable cards.
 * Every value below comes from a mocked server query; nothing is derived from
 * a placeholder, and no editing surface may leak back into the overview.
 */
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

import type { AudioSuggestion } from '@/features/audio/types';
import type { MediaItem } from '@/features/media/services/media.service';
import type { Script } from '@/features/scripts/types';
import type { Thumbnail } from '@/features/thumbnails/types';
import { render, renderArabic } from '../../../../../tests/helpers/workspace-intl';
import { AssetsTab } from './assets-tab';

const mocks = vi.hoisted(() => ({
    preparation: vi.fn(),
    scripts: vi.fn(),
    thumbnails: vi.fn(),
    audio: vi.fn(),
    media: vi.fn(),
    video: vi.fn(),
}));

vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectPreparation: mocks.preparation,
    useProjectVideo: mocks.video,
    useRetryPreparationResource: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({
    useProjectScripts: mocks.scripts,
    useGenerateScript: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: mocks.thumbnails,
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: mocks.audio,
    useGenerateAudio: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: mocks.media,
}));
vi.mock('@/features/seo/hooks/use-seo', () => ({
    useProjectSEO: () => ({ data: null, isLoading: false }),
    useGenerateSEO: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/thumbnails/components/thumbnail-generator', () => ({
    ThumbnailGenerator: () => <div>thumbnail generator</div>,
}));
vi.mock('./project-export', () => ({
    ProjectExport: () => <div>full export panel</div>,
}));
vi.mock('@/features/billing/hooks/use-billing', () => ({
    useBillingSummary: () => ({ data: undefined }),
    useCredits: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }),
}));

const script: Script = {
    id: 's1',
    projectId: 'p1',
    userId: 'u1',
    version: 2,
    status: 'completed',
    wordCount: 120,
    estimatedTime: '30s',
    readingLevel: 'simple',
    sentiment: 'neutral',
    isDeleted: false,
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
    sections: [
        {
            order: 1,
            label: 'Hook',
            content: 'First scene excerpt',
            visualDirection: 'اتجاه بصري كامل لل مشهد الأول',
            transition: 'cut',
            durationSeconds: 5,
        },
        {
            order: 2,
            label: 'CTA',
            content: 'Second scene must stay in Content',
            transition: 'zoom',
            durationSeconds: 4,
        },
    ],
};

const thumbnails: Thumbnail[] = [
    {
        id: 't1',
        projectId: 'p1',
        userId: 'u1',
        prompt: 'Cover concept',
        stylePreset: 'cinematic',
        colorPalette: 'blue',
        dimensions: { width: 1280, height: 720 },
        status: 'completed',
        isDeleted: false,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
        metadata: { cloudinary: { secureUrl: 'https://res.cloudinary.com/c0c/thumb.jpg' } },
    },
    {
        id: 't2',
        projectId: 'p1',
        userId: 'u1',
        prompt: 'Alternative concept',
        stylePreset: 'minimalist',
        colorPalette: 'green',
        dimensions: { width: 1280, height: 720 },
        status: 'pending',
        isDeleted: false,
        createdAt: '2026-11-27T00:00:00.000Z',
        updatedAt: '2026-11-27T00:00:00.000Z',
    },
];

const image = (id: string, slot: number): MediaItem => ({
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
});

const audioRow: AudioSuggestion = {
    id: 'a1',
    projectId: 'p1',
    userId: 'u1',
    mood: 'educational',
    musicType: 'background',
    tracks: [],
    sfxSuggestions: [],
    timelinePlacements: [],
    analysisConfidence: 0.9,
    status: 'completed',
    assetType: 'narration',
    isCurrent: true,
    isDeleted: false,
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
};

const preparation = {
    status: 'completed',
    contentPackageReady: true,
    progress: { percent: 100, completed: 6, total: 6 },
    resources: [
        { kind: 'script', label: 'Script', status: 'completed', dependsOn: [], attempts: 1, resultIds: [] },
    ],
    updatedAt: '2026-11-29T00:00:00.000Z',
};

beforeEach(() => {
    mocks.preparation.mockReturnValue({
        isLoading: false,
        isFetching: false,
        isError: false,
        data: preparation,
        refetch: vi.fn(),
    });
    mocks.scripts.mockReturnValue({ data: [script], isLoading: false, isError: false });
    mocks.thumbnails.mockReturnValue({ data: thumbnails, isLoading: false, isError: false });
    mocks.audio.mockReturnValue({ data: [audioRow], isLoading: false, isError: false });
    mocks.media.mockReturnValue({
        data: { data: [image('m1', 0), image('m2', 1)], meta: { total: 2 } },
        isLoading: false,
        isError: false,
    });
    mocks.video.mockReturnValue({ data: { initialized: false }, isLoading: false, isError: false });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('WP2 assets overview', () => {
    it('renders six compact cards and no editor, generator, player or full export panel', () => {
        const { container } = render(<AssetsTab projectId="p1" role="owner" />);

        expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
            'Thumbnail',
            'Images',
            'Script',
            'Visual Directions',
            'Transitions',
            'Audio',
        ]);
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(container.querySelector('audio')).toBeNull();
        expect(screen.queryByText('thumbnail generator')).toBeNull();
        expect(screen.queryByText('full export panel')).toBeNull();
        // The backend-owned readiness summary stays condensed: no resource table.
        expect(
            screen.queryByRole('list', { name: 'Prepared content resources' })
        ).toBeNull();
    });

    it('links every card to the destination that owns the work', () => {
        render(<AssetsTab projectId="p1" role="owner" />);

        expect(screen.getByRole('link', { name: 'View and edit thumbnail' }).getAttribute('href')).toBe(
            '/projects/p1?tab=media#thumbnail'
        );
        expect(screen.getByRole('link', { name: 'Open Media Library' }).getAttribute('href')).toBe(
            '/projects/p1?tab=media#gallery'
        );
        for (const link of screen.getAllByRole('link', { name: 'Edit script' })) {
            expect(link.getAttribute('href')).toBe('/projects/p1?tab=content#scripts');
        }
        expect(screen.getByRole('link', { name: 'Open Audio' }).getAttribute('href')).toBe(
            '/projects/p1?tab=audio#narration'
        );
        expect(screen.getByRole('link', { name: 'Export project' }).getAttribute('href')).toBe(
            '/projects/p1?tab=preview&stage=export#export'
        );
    });

    it('shows real server values, an excerpt only, and isolated transition wire values', () => {
        render(<AssetsTab projectId="p1" role="owner" />);
        // Script, directions and audio live behind the overview's disclosure now: they have their
        // own tabs, and the overview keeps only the two decisions that exist nowhere else.
        fireEvent.click(screen.getByText('More detail: script, visual directions, audio'));

        expect(screen.getAllByRole('img').map((node) => node.getAttribute('src'))).toContain(
            'https://res.cloudinary.com/c0c/thumb.jpg'
        );
        expect(screen.getByText('1 alternative(s)')).toBeVisible();
        expect(screen.getByText('2 image(s)')).toBeVisible();
        expect(screen.getByText('Version 2 · 2 scene(s)')).toBeVisible();
        expect(screen.getByText('First scene excerpt')).toBeVisible();
        expect(screen.queryByText('Second scene must stay in Content')).toBeNull();
        expect(screen.getByText('اتجاه بصري كامل لل مشهد الأول').getAttribute('dir')).toBe('auto');
        expect(screen.getByText('Cut')).toBeVisible();
        expect(screen.getByText('Zoom')).toBeVisible();
        expect(screen.getByText('cut').closest('bdi')?.getAttribute('dir')).toBe('ltr');
        expect(screen.queryByText(/Zoom In|Zoom Out/)).toBeNull();
        expect(screen.getByText('1 audio layer(s)')).toBeVisible();
    });

    it('counts the scene images the composition uses, not a numeric metadata slot', () => {
        // Generation and preparation store Unsplash metadata with no numeric slot; the card
        // used to report "no scene images" on a project whose composition had one per scene.
        mocks.media.mockReturnValue({ data: { data: [], meta: { total: 0 } }, isLoading: false, isError: false });
        mocks.video.mockReturnValue({
            data: {
                initialized: true,
                projectId: 'p1',
                detail: {
                    images: [
                        { id: 'i1', url: 'https://images.unsplash.com/a', alt: 'coffee cup' },
                        { id: 'i2', url: 'https://images.unsplash.com/b', alt: 'roasting beans' },
                        { id: 'i3', url: 'https://images.unsplash.com/c', alt: 'pour over' },
                    ],
                },
            },
            isLoading: false,
            isError: false,
        });

        render(<AssetsTab projectId="p1" role="owner" />);

        expect(screen.getByText('3 image(s)')).toBeVisible();
        expect(screen.queryByText('No scene images yet.')).toBeNull();
    });

    it('never renders an image without a stored URL', () => {
        mocks.thumbnails.mockReturnValue({
            data: [{ ...thumbnails[1]!, status: 'generating' }],
            isLoading: false,
            isError: false,
        });

        const { container } = render(<AssetsTab projectId="p1" role="owner" />);

        const sources = [...container.querySelectorAll('img')].map((node) => node.getAttribute('src'));
        expect(sources.length).toBeGreaterThan(0);
        expect(sources.every((src) => Boolean(src))).toBe(true);
        expect(sources).not.toContain('undefined');
        expect(screen.getByText('Generating')).toBeVisible();
    });

    it('uses the Arabic catalog for every card in RTL', () => {
        renderArabic(<AssetsTab projectId="p1" role="owner" />);

        expect(screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)).toEqual([
            'الصورة المصغّرة',
            'الصور',
            'النص',
            'التوجيهات البصرية',
            'الانتقالات',
            'الصوتيات',
        ]);
        expect(screen.getByRole('link', { name: 'فتح مكتبة الوسائط' })).toBeVisible();
        for (const link of screen.getAllByRole('link', { name: 'تعديل النص' })) {
            expect(link.getAttribute('href')).toBe('/projects/p1?tab=content#scripts');
        }
    });
});

describe('the overview keeps to what only it decides', () => {
    it('folds script, directions and audio away until asked', () => {
        const { container } = render(<AssetsTab projectId="p1" role="owner" />);
        const more = container.querySelector('[data-testid="assets-overview-more"]') as HTMLDetailsElement;
        expect(more).toBeTruthy();
        expect(more.open).toBe(false);
        // The two decisions that exist nowhere else stay open.
        expect(screen.getByText('2 image(s)')).toBeVisible();
        expect(screen.getByText('1 alternative(s)')).toBeVisible();
    });
});
