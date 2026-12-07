// @vitest-environment jsdom
/**
 * The library's "all projects" view only queried each project's media, so
 * media that belongs to no project was unreachable and the view rendered "no
 * media" over rows the account owns. This pins the unfiled query and the merge.
 */
import { describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const getMedia = vi.fn();

vi.mock('../services/media.service', () => ({
    mediaService: { getMedia: (...args: unknown[]) => getMedia(...args) },
}));

import { useAllProjectsMedia } from './use-media';

const row = (id: string, createdAt: string, projectId?: string) => ({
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
});

getMedia.mockImplementation((params: { projectId?: string }) =>
    Promise.resolve({
        data: params?.projectId ? [row('scoped', '2026-11-01T00:00:00.000Z', 'p1')] : [row('unfiled', '2026-12-02T00:00:00.000Z')],
        meta: { page: 1, limit: 50, total: 1 },
    })
);

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

describe('useAllProjectsMedia', () => {
    it('includes media that belongs to no project', async () => {
        const { result } = renderHook(() => useAllProjectsMedia(['p1'], true), { wrapper });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(getMedia).toHaveBeenCalledWith({ limit: 50 });
        expect(result.current.items.map((item) => item._id)).toEqual(['unfiled', 'scoped']);
    });

    it('still shows unfiled media when the account has no projects loaded', async () => {
        const { result } = renderHook(() => useAllProjectsMedia([], true), { wrapper });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.items.map((item) => item._id)).toEqual(['unfiled']);
    });
});
