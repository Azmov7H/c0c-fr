// @vitest-environment jsdom
/**
 * WP6 — Preview is review-only. Every visible row is derived from stored
 * project/script/media/voiceover records; no image carries an action and no
 * narration is synthesised by the client.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';

import type { VoiceoverRecord } from '@/features/advertisements/types';
import { render } from '../../../../../tests/helpers/workspace-intl';
import { PreviewPanel } from './preview-panel';

const mocks = vi.hoisted(() => ({
    project: { data: { _id: 'p1', title: 'A project' } as Record<string, unknown>, isLoading: false },
    scripts: { data: [] as Array<Record<string, unknown>>, isLoading: false },
    thumbnails: { data: [] as Array<Record<string, unknown>>, isLoading: false },
    media: { data: { data: [] as Array<Record<string, unknown>> }, isLoading: false },
    detail: null as Record<string, unknown> | null,
}));

vi.mock('../../hooks/use-projects', () => ({ useProject: () => mocks.project }));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({ useProjectScripts: () => mocks.scripts }));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => mocks.thumbnails,
}));
vi.mock('@/features/media/hooks/use-media', () => ({ useProjectMedia: () => mocks.media }));
vi.mock('@/features/audio/hooks/use-audio', () => ({ useProjectAudio: () => ({ data: [], isLoading: false }) }));
vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectVideo: () => ({ data: mocks.detail, isLoading: false }),
}));

const voiceover = (segments: VoiceoverRecord['segments']): VoiceoverRecord =>
    ({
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
        fileUrl: 'https://res.cloudinary.com/demo/full.wav',
        publicId: 'full',
        status: 'partial',
        segments,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
    }) as VoiceoverRecord;

const segment = (
    id: string,
    index: number,
    text: string,
    status: VoiceoverRecord['segments'][number]['status'],
    fileUrl?: string
) =>
    ({
        id,
        index,
        text,
        charStart: 0,
        charEnd: text.length,
        sha256: `sha-${id}`,
        status,
        fileUrl,
        durationSec: fileUrl ? 3 : undefined,
        attempts: 1,
    }) as VoiceoverRecord['segments'][number];

beforeEach(() => {
    mocks.project = { data: { _id: 'p1', title: 'A project' }, isLoading: false };
    mocks.scripts = {
        data: [
            {
                id: 's1',
                version: 2,
                wordCount: 42,
                isDeleted: false,
                createdAt: '2026-11-28T00:00:00.000Z',
                sections: [
                    {
                        order: 1,
                        label: 'scene',
                        content: 'Opening caption',
                        narration: 'Opening narration',
                        durationSeconds: 3,
                        transition: 'cut',
                    },
                    {
                        order: 2,
                        label: 'scene',
                        content: 'Closing caption',
                        narration: 'Closing narration',
                        durationSeconds: 4,
                        transition: 'dissolve',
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
                imageUrl: 'https://res.cloudinary.com/demo/thumb.png',
                createdAt: '2026-11-28T00:00:00.000Z',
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
                    fileUrl: 'https://res.cloudinary.com/demo/img1.png',
                    metadata: { slot: 0 },
                },
                {
                    _id: 'm2',
                    title: 'Scene 2',
                    category: 'image',
                    fileUrl: 'https://res.cloudinary.com/demo/img2.png',
                    metadata: { slot: 1 },
                },
            ],
        },
        isLoading: false,
    };
    mocks.detail = {
        detail: {
            advertisement: {
                id: 'ad1',
                projectId: 'p1',
                voiceover: voiceover([
                    segment('seg-1', 0, 'Opening narration', 'completed', 'https://res.cloudinary.com/demo/1.wav'),
                    segment('seg-2', 1, 'Closing narration', 'failed'),
                ]),
            },
        },
    };
});

describe('WP6 preview panel', () => {
    it('shows the server-backed cover as review-only with no actions on images', () => {
        const { container } = render(<PreviewPanel projectId="p1" />);

        expect(screen.getByAltText('Project thumbnail')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/thumb.png'
        );
        expect(screen.getByText(/no saved primary/i)).toBeVisible();
        const strip = container.querySelector('#preview-images');
        expect(strip?.querySelector('.overflow-x-auto')).not.toBeNull();
        expect(strip?.querySelectorAll('img')).toHaveLength(2);
        expect(strip?.querySelectorAll('button, a')).toHaveLength(0);
    });

    it('renders scene number, image, text, duration, transition and stored voice state', () => {
        const { container } = render(<PreviewPanel projectId="p1" />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: /scenes/i }));
        fireEvent.click(screen.getByRole('tab', { name: /scenes/i }));

        expect(screen.getAllByText('Scene 1').length).toBeGreaterThan(0);
        expect(screen.getByText('Opening caption')).toBeVisible();
        expect(screen.getByText('Closing caption')).toBeVisible();
        expect(screen.getByText('Cut')).toBeVisible();
        expect(screen.getByText('Dissolve')).toBeVisible();
        expect(screen.getAllByText('3s').length).toBeGreaterThan(0);
        expect(screen.getByLabelText('Scene 1 narration')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/1.wav'
        );
        expect(screen.queryByLabelText('Narration playback')).toBeNull();
        expect(container.querySelectorAll('audio')).toHaveLength(1);
        expect(screen.getByText(/Still missing: narration/i)).toBeTruthy();
    });

    it('reports missing scene narration without generating a player', () => {
        mocks.detail = {
            detail: { advertisement: { id: 'ad1', projectId: 'p1', voiceover: null } },
        };
        render(<PreviewPanel projectId="p1" />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: /scenes/i }));
        fireEvent.click(screen.getByRole('tab', { name: /scenes/i }));

        expect(screen.getAllByText('Missing').length).toBe(2);
        expect(document.querySelectorAll('audio')).toHaveLength(0);
        expect(screen.getByText(/Still missing: narration/i)).toBeTruthy();
    });
});
