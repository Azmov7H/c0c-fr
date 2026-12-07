// @vitest-environment jsdom
/**
 * The concept button must call the billable /generate endpoint, which stores
 * a completed thumbnail. The plain create endpoint stores a draft row that
 * stays 'pending' forever — the stuck-pending thumbnail bug.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enThumbnails from '../../../../messages/en/thumbnails.json';
import { ThumbnailGenerator } from './thumbnail-generator';

const mocks = vi.hoisted(() => ({
    generate: vi.fn(),
    create: vi.fn(),
    thumbnails: [] as { _id: string; imageUrl: string; status: string; isDeleted: boolean; createdAt: string }[],
}));

vi.mock('../hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => ({ data: mocks.thumbnails, isLoading: false }),
    useGenerateThumbnail: () => ({ mutate: mocks.generate, isPending: false }),
    useCreateThumbnail: () => ({ mutate: mocks.create, isPending: false }),
}));

const renderGenerator = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ thumbnails: enThumbnails }}>
            <ThumbnailGenerator projectId="p1" />
        </NextIntlClientProvider>
    );

describe('ThumbnailGenerator', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('generates through the billable endpoint, never the draft create', () => {
        renderGenerator();
        fireEvent.change(screen.getByPlaceholderText(/cybernetic detective/i), {
            target: { value: 'neon city skyline' },
        });
        fireEvent.click(screen.getByRole('button', { name: /breathe life/i }));

        expect(mocks.generate).toHaveBeenCalledWith({
            projectId: 'p1',
            prompt: 'neon city skyline',
            stylePreset: '3d-render',
        });
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('offers no raw download of the stored thumbnail', () => {
        mocks.thumbnails = [
            {
                _id: 't1',
                imageUrl: 'https://cdn.example.com/thumb.jpg',
                status: 'completed',
                isDeleted: false,
                createdAt: '2026-12-07T00:00:00.000Z',
            },
        ];
        const { container } = renderGenerator();
        // A raw file download hands over a project asset without touching the
        // export count, which is the leak the owner complained about.
        expect(container.querySelector('a[download]')).toBeNull();
        expect(container.querySelector('a[href="https://cdn.example.com/thumb.jpg"]')).toBeNull();
        mocks.thumbnails = [];
    });
});
