// @vitest-environment jsdom
/**
 * The project's narration is stored as ordered parts on the audio asset, with no
 * merged file and no per-scene voiceover record. The panel used to report every
 * scene as failed and list narration as missing while the parts were on disk.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, fireEvent } from '@testing-library/react';

import { render } from '../../../../../tests/helpers/workspace-intl';
import { PreviewPanel } from './preview-panel';

const narrationParts = Array.from({ length: 32 }).map((_, index) => ({
    index,
    fileUrl: `https://res.cloudinary.com/x/part-${index}.mp3`,
    durationSec: 50,
}));

vi.mock('../../hooks/use-projects', () => ({
    useProject: () => ({ data: { _id: 'p1', title: 'A project' }, isLoading: false }),
}));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({
    useProjectScripts: () => ({
        data: [
            {
                id: 's1',
                version: 2,
                wordCount: 42,
                isDeleted: false,
                createdAt: '2026-11-01T00:00:00.000Z',
                sections: [{ order: 1, label: 'Hook', content: 'Hello there', durationSeconds: 3 }],
            },
        ],
        isLoading: false,
    }),
}));
vi.mock('@/features/thumbnails/hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: [] }, isLoading: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({
        data: [
            {
                id: 'a1',
                projectId: 'p1',
                userId: 'u1',
                assetType: 'narration',
                status: 'completed',
                isCurrent: true,
                isDeleted: false,
                durationSeconds: 1723,
                narrationSegments: narrationParts,
                tracks: [],
                sfxSuggestions: [],
                timelinePlacements: [],
                createdAt: '2026-12-05T02:12:25.598Z',
                updatedAt: '2026-12-05T02:12:25.598Z',
            },
        ],
        isLoading: false,
    }),
}));
vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectVideo: () => ({ data: { initialized: false, projectId: 'p1' }, isLoading: false }),
}));

afterEach(cleanup);

describe('preview panel narration', () => {
    it('does not report narration missing when the parts are stored', () => {
        render(<PreviewPanel projectId="p1" />);
        expect(screen.queryByText(/Still missing:.*narration/i)).toBeNull();
    });

    it('plays the stored narration and says how many parts there are', () => {
        render(<PreviewPanel projectId="p1" />);
        fireEvent.mouseDown(screen.getByRole('tab', { name: /scenes/i }));
        fireEvent.click(screen.getByRole('tab', { name: /scenes/i }));
        const player = screen.getByLabelText('Play the full narration') as HTMLAudioElement;
        expect(player.getAttribute('src')).toBe('https://res.cloudinary.com/x/part-0.mp3');
        expect(screen.getByText(/32 parts, playing part 1/)).toBeTruthy();
    });
});
