import { describe, expect, it } from 'vitest';
import { audioAssetsToMedia } from './project-audio-assets';
import type { AudioSuggestion } from '@/features/audio/types';

const labels = { narration: 'Narration', music: 'Music', sfx: 'Sound effects', soundmail: 'Sound Mail' };

const row = (over: Partial<AudioSuggestion>): AudioSuggestion =>
    ({
        id: 'a1',
        projectId: 'p1',
        userId: 'u1',
        mood: 'neutral',
        musicType: 'Voiceover',
        tracks: [],
        sfxSuggestions: [],
        timelinePlacements: [],
        analysisConfidence: 0,
        status: 'completed',
        isCurrent: true,
        isDeleted: false,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        ...over,
    }) as AudioSuggestion;

describe('audioAssetsToMedia', () => {
    it('turns the project voice-over into a playable audio card', () => {
        const [item] = audioAssetsToMedia(
            [row({ id: 'a1', fileUrl: 'https://cdn.example.com/vo.mp3', durationSeconds: 42, assetType: 'narration' })],
            'p1',
            labels
        );
        expect(item.category).toBe('audio');
        expect(item.title).toBe('Narration');
        expect(item.fileUrl).toBe('https://cdn.example.com/vo.mp3');
        expect(item.duration).toBe(42);
        expect(item.source).toBe('generated');
        expect(item.projectId).toBe('p1');
    });

    it('labels music and sound-effect rows by layer', () => {
        const items = audioAssetsToMedia(
            [
                row({ id: 'a2', fileUrl: 'https://cdn.example.com/music.mp3', assetType: 'music' }),
                row({ id: 'a3', fileUrl: 'https://cdn.example.com/sfx.mp3', assetType: 'sfx' }),
            ],
            'p1',
            labels
        );
        expect(items.map((item) => item.title)).toEqual(['Music', 'Sound effects']);
    });

    it('skips rows with no stored bytes and deleted rows', () => {
        const items = audioAssetsToMedia(
            [
                row({ id: 'a4', assetType: 'music' }),
                row({ id: 'a5', fileUrl: 'https://cdn.example.com/x.mp3', isDeleted: true }),
            ],
            'p1',
            labels
        );
        expect(items).toEqual([]);
    });

    it('returns nothing when the project has no audio rows', () => {
        expect(audioAssetsToMedia(undefined, 'p1', labels)).toEqual([]);
    });
});
