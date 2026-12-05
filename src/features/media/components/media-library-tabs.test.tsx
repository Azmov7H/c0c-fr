// @vitest-environment jsdom
/**
 * The library's tabs are plural, media categories are singular. When the two
 * were compared directly the Images tab rendered an empty state for media that
 * exists, so this pins the mapping and the card previews.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../messages/en/media.json';
import { MediaLibrary } from './media-library';

const image = {
    _id: 'm1',
    userId: 'u1',
    projectId: 'p1',
    title: 'Desert signboard',
    category: 'image',
    source: 'external',
    mimeType: 'image/jpeg',
    fileUrl: 'https://images.unsplash.com/photo-1',
    isPublic: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
};

const audio = {
    ...image,
    _id: 'm2',
    title: 'Narration take',
    category: 'audio',
    mimeType: 'audio/mpeg',
    fileUrl: 'https://cdn.example.com/narration.mp3',
};

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => ({ data: { data: [{ _id: 'p1', title: 'Project' }] }, isLoading: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: [] }, isLoading: false }),
    useAllProjectsMedia: () => ({
        items: [image, audio],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
    }),
    useUploadCapability: () => ({ data: { enabled: false, maxBytes: 8388608, acceptedTypes: [] } }),
    useUploadMedia: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/i18n/navigation', () => ({
    Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
    usePathname: () => '/media',
    useRouter: () => ({ push: vi.fn() }),
}));

const renderUi = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ media: messages }}>
            <MediaLibrary />
        </NextIntlClientProvider>
    );

describe('MediaLibrary tabs', () => {
    it('lists media of every category on the all tab', () => {
        renderUi();
        expect(screen.getByText('Desert signboard')).toBeTruthy();
        expect(screen.getByText('Narration take')).toBeTruthy();
    });

    it('shows image items under the images tab and audio under the audio tab', () => {
        renderUi();
        // Radix tabs activate on mousedown, not click.
        fireEvent.mouseDown(screen.getByRole('tab', { name: /images/i }), { button: 0 });
        expect(screen.getByText('Desert signboard')).toBeTruthy();
        expect(screen.queryByText('Narration take')).toBeNull();

        fireEvent.mouseDown(screen.getByRole('tab', { name: /^audio$/i }), { button: 0 });
        expect(screen.getByText('Narration take')).toBeTruthy();
        expect(screen.queryByText('Desert signboard')).toBeNull();
    });

    it('renders the image itself and a player for audio', () => {
        renderUi();
        const img = screen.getByAltText('Desert signboard') as HTMLImageElement;
        expect(img.getAttribute('src')).toBe('https://images.unsplash.com/photo-1');
        expect(screen.getByTestId('media-audio-player')).toBeTruthy();
    });
});
