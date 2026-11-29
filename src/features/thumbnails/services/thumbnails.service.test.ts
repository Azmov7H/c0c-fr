import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/services/api-client';
import { thumbnailsService } from './thumbnails.service';

vi.mock('@/services/api-client', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
        delete: vi.fn(),
    },
}));

const post = vi.mocked(apiClient.post);

describe('WP4 thumbnail generation contract', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        post.mockResolvedValue({
            data: { success: true, data: { id: 't1', projectId: 'p1', status: 'pending' } },
        } as never);
    });

    it('posts to the billable /thumbnails/generate route with a stable idempotency key', async () => {
        const input = {
            projectId: 'p1',
            prompt: 'cover concept',
            stylePreset: 'cinematic' as const,
        };

        await thumbnailsService.generateThumbnail(input);
        await thumbnailsService.generateThumbnail(input);

        expect(post).toHaveBeenCalledTimes(2);
        expect(post).toHaveBeenCalledWith(
            '/thumbnails/generate',
            input,
            expect.objectContaining({
                headers: expect.objectContaining({
                    'Idempotency-Key': expect.stringMatching(/^thumbnails-generate-/),
                }),
            })
        );
        expect(post.mock.calls[0]![2]?.headers?.['Idempotency-Key']).toBe(
            post.mock.calls[1]![2]?.headers?.['Idempotency-Key']
        );
        // The raw row-creation path must not be the generation surface.
        expect(post.mock.calls.every(([url]) => url !== '/thumbnails')).toBe(true);
    });

    it('does not reuse an idempotency key for a different payload', async () => {
        await thumbnailsService.generateThumbnail({ projectId: 'p1' });
        await thumbnailsService.generateThumbnail({ projectId: 'p1', prompt: 'different' });

        const [first, second] = post.mock.calls.map(
            ([, , options]) => options?.headers?.['Idempotency-Key']
        );
        expect(first).not.toBe(second);
    });
});
