// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../messages/en/media.json';
import { MediaLibrary } from './media-library';

const state = vi.hoisted(() => ({ enabled: false }));

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => ({ data: { data: [{ _id: 'p1', title: 'Project' }] }, isLoading: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: [] }, isLoading: false }),
    useAllProjectsMedia: () => ({ items: [], isLoading: false }),
    useUploadCapability: () => ({ data: { enabled: state.enabled, maxBytes: 8388608, acceptedTypes: ['image/png'] } }),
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

describe('MediaLibrary upload button', () => {
    it('stays disabled and says why while the server reports storage is not configured', () => {
        state.enabled = false;
        renderUi();
        expect((screen.getByRole('button', { name: /upload/i }) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByText(/disabled until a storage provider/i)).toBeTruthy();
    });

    it('asks for a project first when uploads are enabled but none is chosen', () => {
        state.enabled = true;
        renderUi();
        const button = screen.getByRole('button', { name: /upload/i }) as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        expect(button.title).toMatch(/choose a project/i);
        expect(screen.queryByText(/disabled until a storage provider/i)).toBeNull();
    });
});
