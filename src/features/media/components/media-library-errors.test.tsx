// @vitest-environment jsdom
/** A failed media fetch must render an error + retry, never a fake "no media". */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../messages/en/media.json';
import { MediaLibrary } from './media-library';

const state = vi.hoisted(() => ({
    allError: false,
    refetch: vi.fn(),
}));

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => ({ data: { data: [{ _id: 'p1', title: 'Project' }] }, isLoading: false }),
}));
vi.mock('@/features/media/hooks/use-media', () => ({
    useProjectMedia: () => ({ data: { data: [] }, isLoading: false }),
    useAllProjectsMedia: () =>
        state.allError
            ? { items: [], isLoading: false, isError: true, error: new Error('boom'), refetch: state.refetch }
            : { items: [], isLoading: false, isError: false, error: null, refetch: state.refetch },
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

describe('MediaLibrary load failure', () => {
    it('shows an error with retry instead of the empty state', () => {
        state.allError = true;
        renderUi();
        expect(screen.getByText('Could not load media')).toBeTruthy();
        expect(screen.queryByText(/no media/i)).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /retry/i }));
        expect(state.refetch).toHaveBeenCalled();
        state.allError = false;
    });
});
