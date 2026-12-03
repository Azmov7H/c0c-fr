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
}));

vi.mock('../hooks/use-thumbnails', () => ({
    useProjectThumbnails: () => ({ data: [], isLoading: false }),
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
});
