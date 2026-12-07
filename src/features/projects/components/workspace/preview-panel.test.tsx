// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, fireEvent } from '@testing-library/react';

import { render } from '../../../../../tests/helpers/workspace-intl';
import { PreviewPanel } from './preview-panel';

const mocks = vi.hoisted(() => ({
    project: { data: { _id: 'p1', title: 'A project' }, isLoading: false },
    scripts: { data: [] as unknown[], isLoading: false },
    thumbnails: { data: [] as unknown[], isLoading: false },
    media: { data: { data: [] as unknown[] }, isLoading: false },
    detail: null as Record<string, unknown> | null,
}));

vi.mock('../../hooks/use-projects', () => ({
    useProject: () => mocks.project,
}));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({
    useProjectScripts: () => mocks.scripts,
}));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => mocks.thumbnails,
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => mocks.media,
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({ useProjectAudio: () => ({ data: [], isLoading: false }) }));
vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectVideo: () => ({ data: mocks.detail, isLoading: false }),
}));

const voiceover = {
    projectId: 'p1',
    advertisementId: 'ad1',
    scriptId: 's1',
    scriptHash: 'hash',
    language: 'ar',
    locale: 'ar-XA',
    voiceId: 'v1',
    provider: 'nvidia-audio',
    model: 'model',
    format: 'wav',
    sampleRateHz: 22050,
    durationSec: 3,
    fileUrl: 'https://res.cloudinary.com/x/narration.wav',
    publicId: 'narration',
    status: 'completed',
    segments: [
        {
            id: 'seg1',
            index: 0,
            text: 'Hello there',
            charStart: 0,
            charEnd: 11,
            sha256: 'sha',
            status: 'completed',
            fileUrl: 'https://res.cloudinary.com/x/scene1.wav',
            durationSec: 3,
            attempts: 1,
        },
    ],
    createdAt: '2026-11-28T00:00:00.000Z',
    updatedAt: '2026-11-28T00:00:00.000Z',
};

beforeEach(() => {
    mocks.project = { data: { _id: 'p1', title: 'A project' }, isLoading: false };
    mocks.scripts = { data: [], isLoading: false };
    mocks.thumbnails = { data: [], isLoading: false };
    mocks.media = { data: { data: [] }, isLoading: false };
    mocks.detail = null;
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('preview panel (WP6)', () => {
    it('says plainly that there is nothing to preview yet', () => {
        render(<PreviewPanel projectId="p1" />);

        expect(screen.getByText('Nothing to preview yet')).toBeTruthy();
    });

    it('lists what is still missing instead of hiding it', () => {
        mocks.scripts = {
            data: [
                {
                    id: 's1',
                    version: 2,
                    wordCount: 42,
                    sections: [{ order: 0, label: 'Hook', content: 'Hello there' }],
                    isDeleted: false,
                    createdAt: '2026-11-01T00:00:00.000Z',
                },
            ],
            isLoading: false,
        };

        render(<PreviewPanel projectId="p1" />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: /scenes/i }));
        fireEvent.click(screen.getByRole('tab', { name: /scenes/i }));

        expect(screen.getByText(/Still missing: thumbnail, scene images, narration/i)).toBeTruthy();
        expect(screen.getByText('Hello there')).toBeTruthy();
    });

    it('assembles stored assets and per-scene narration only', () => {
        mocks.scripts = {
            data: [
                {
                    id: 's1',
                    version: 2,
                    wordCount: 42,
                    isDeleted: false,
                    createdAt: '2026-11-01T00:00:00.000Z',
                    sections: [
                        {
                            order: 1,
                            label: 'Hook',
                            content: 'Hello there',
                            durationSeconds: 3,
                            transition: 'cut',
                        },
                    ],
                },
            ],
            isLoading: false,
        };
        mocks.thumbnails = {
            data: [
                {
                    id: 't1',
                    status: 'completed',
                    imageUrl: 'https://res.cloudinary.com/x/thumb.png',
                    createdAt: '2026-11-01T00:00:00.000Z',
                },
            ],
            isLoading: false,
        };
        mocks.media = {
            data: {
                data: [
                    {
                        _id: 'm1',
                        title: 'Scene 1',
                        category: 'image',
                        fileUrl: 'https://res.cloudinary.com/x/img.png',
                        metadata: { slot: 0 },
                    },
                ],
            },
            isLoading: false,
        };
        mocks.detail = { detail: { advertisement: { id: 'ad1', projectId: 'p1', voiceover } } };

        render(<PreviewPanel projectId="p1" />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: /scenes/i }));
        fireEvent.click(screen.getByRole('tab', { name: /scenes/i }));

        expect(screen.queryByText(/Still missing/i)).toBeNull();
        expect(screen.getByAltText('Project thumbnail')).toBeTruthy();
        expect(screen.getAllByAltText('Scene image 1').length).toBeGreaterThan(0);
        expect(screen.getByLabelText('Scene 1 narration')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/x/scene1.wav'
        );
        expect(screen.queryByLabelText('Narration playback')).toBeNull();
    });

    it('shows a skeleton while the assets load', () => {
        mocks.scripts = { data: [], isLoading: true };
        render(<PreviewPanel projectId="p1" />);

        expect(screen.getByLabelText('Loading preview')).toBeTruthy();
    });
});
