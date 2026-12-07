import { describe, expect, it } from 'vitest';
import type { MediaItem } from '../services/media.service';
import { mergeMediaItems } from './merge-media';

const media = (id: string, createdAt: string, projectId?: string): MediaItem =>
    ({
        _id: id,
        userId: 'u1',
        projectId,
        title: id,
        category: 'image',
        source: 'external',
        mimeType: 'image/jpeg',
        fileUrl: `https://cdn.example.com/${id}.jpg`,
        isPublic: false,
        createdAt,
        updatedAt: createdAt,
    }) as MediaItem;

describe('mergeMediaItems', () => {
    it('keeps media that belongs to no project', () => {
        const merged = mergeMediaItems([media('a', '2026-12-01T00:00:00.000Z', 'p1')], [media('unfiled', '2026-11-01T00:00:00.000Z')]);
        expect(merged.map((item) => item._id)).toEqual(['a', 'unfiled']);
    });

    it('renders one card per asset when a row comes back twice', () => {
        const row = media('a', '2026-12-01T00:00:00.000Z', 'p1');
        expect(mergeMediaItems([row], [row])).toHaveLength(1);
    });

    it('sorts newest first across every query', () => {
        const merged = mergeMediaItems(
            [media('old', '2026-10-01T00:00:00.000Z', 'p1')],
            [media('new', '2026-12-02T00:00:00.000Z')],
            [media('mid', '2026-11-05T00:00:00.000Z', 'p2')]
        );
        expect(merged.map((item) => item._id)).toEqual(['new', 'mid', 'old']);
    });

    it('tolerates queries that returned nothing', () => {
        expect(mergeMediaItems(undefined, [], [media('a', '2026-12-01T00:00:00.000Z')])).toHaveLength(1);
    });
});
