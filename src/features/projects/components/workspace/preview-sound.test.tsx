// @vitest-environment jsdom
/**
 * Dec 5 feedback: the preview must let the writer hear the sound effects and
 * the voice-over before exporting. A layer with stored bytes plays; a layer
 * that only carries suggestions says so.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';

import { render } from '../../../../../tests/helpers/workspace-intl';
import { PreviewPanel } from './preview-panel';

const mocks = vi.hoisted(() => ({
    audio: [] as Array<Record<string, unknown>>,
}));

vi.mock('../../hooks/use-projects', () => ({
    useProject: () => ({ data: { _id: 'p1', title: 'A project' }, isLoading: false }),
}));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({ useProjectScripts: () => ({ data: [], isLoading: false }) }));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({ useProjectThumbnails: () => ({ data: [], isLoading: false }) }));
vi.mock('@/features/media/hooks/use-media', () => ({ useProjectMedia: () => ({ data: { data: [] }, isLoading: false }) }));
vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectVideo: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({ data: mocks.audio, isLoading: false }),
}));

const layer = (overrides: Record<string, unknown>) => ({
    id: 'a1',
    projectId: 'p1',
    userId: 'u1',
    mood: 'suspenseful',
    musicType: 'dark ambient',
    tracks: [],
    sfxSuggestions: [],
    timelinePlacements: [],
    analysisConfidence: 1,
    status: 'completed',
    isCurrent: true,
    isDeleted: false,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z',
    ...overrides,
});

afterEach(() => {
    cleanup();
    mocks.audio = [];
});

describe('preview sound and effects', () => {
    it('plays a stored effect layer before export', async () => {
        mocks.audio = [
            layer({
                id: 'sfx1',
                assetType: 'sfx',
                fileUrl: 'https://res.cloudinary.com/demo/sfx.mp3',
                sfxSuggestions: [{ name: 'Desert wind', category: 'ambience', description: '' }],
            }),
        ];
        render(<PreviewPanel projectId="p1" />);

        const card = (await screen.findByText('Sound and effects')).closest('[data-slot="card"]') as HTMLElement;
        expect(card).toBeTruthy();
        expect(card.querySelector('audio[src="https://res.cloudinary.com/demo/sfx.mp3"]')).toBeTruthy();
        expect(card.textContent).toContain('Effect: Desert wind');
    });

    it('names unrendered suggestions instead of faking a player', async () => {
        mocks.audio = [
            layer({
                id: 'sfx2',
                assetType: 'sfx',
                sfxSuggestions: [{ name: 'Crowd murmur', category: 'crowd', description: '' }],
            }),
        ];
        render(<PreviewPanel projectId="p1" />);

        const card = (await screen.findByText('Sound and effects')).closest('[data-slot="card"]') as HTMLElement;
        expect(within(card).getByText('Crowd murmur')).toBeTruthy();
        expect(card.querySelector('audio')).toBeNull();
        expect(within(card).getByText(/not been rendered yet/i)).toBeTruthy();
    });

    it('shows the full narration track when one is stored', async () => {
        mocks.audio = [
            layer({ id: 'n1', assetType: 'narration', fileUrl: 'https://res.cloudinary.com/demo/full.wav' }),
        ];
        render(<PreviewPanel projectId="p1" />);

        expect(await screen.findByText('Full narration')).toBeTruthy();
        expect(document.querySelector('audio[src="https://res.cloudinary.com/demo/full.wav"]')).toBeTruthy();
    });
});
