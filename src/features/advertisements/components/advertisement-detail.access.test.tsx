// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { AdvertisementDetail } from './advertisement-detail';

const mocks = vi.hoisted(() => ({
    members: undefined as unknown,
    currentUserId: 'user-1',
}));

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'ad-1' }) }));
vi.mock('../hooks/use-advertisements', () => ({
    useAdvertisement: () => ({ data: detailFixture(), isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/features/projects/hooks/use-collaboration', () => ({
    useProjectMembers: () => ({ data: mocks.members, isLoading: mocks.members === undefined }),
}));
vi.mock('@/store/auth-store', () => ({
    useAuthStore: (select: (state: { user: { id: string } }) => unknown) => select({ user: { id: mocks.currentUserId } }),
}));
vi.mock('./video-pipeline', () => ({
    VideoPipeline: ({ canEdit }: { canEdit: boolean }) => (
        <div data-testid="pipeline">{canEdit ? 'editable' : 'readonly'}</div>
    ),
}));

const renderPage = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <AdvertisementDetail />
        </NextIntlClientProvider>
    );

afterEach(cleanup);

describe('access state on the ad detail page', () => {
    it('says it is still checking while the members query has not answered', () => {
        mocks.members = undefined;
        renderPage();
        expect(screen.getByRole('status').textContent).toContain('Checking your access');
        // The actions stay off, but the page no longer implies a permission verdict.
        expect(screen.getByTestId('pipeline').textContent).toBe('readonly');
        expect(screen.queryByText(/view-only/)).toBeNull();
    });

    it('enables editing for the project owner', () => {
        mocks.members = { owner: { userId: 'user-1' }, members: [] };
        renderPage();
        expect(screen.getByTestId('pipeline').textContent).toBe('editable');
        expect(screen.queryByRole('status')).toBeNull();
        expect(screen.queryByText(/view-only/)).toBeNull();
    });

    it('states view-only access in words when the role really is viewer', () => {
        mocks.members = { owner: { userId: 'someone-else' }, members: [{ userId: 'user-1', role: 'viewer' }] };
        renderPage();
        expect(screen.getByText(/view-only access/)).toBeVisible();
        expect(screen.getByTestId('pipeline').textContent).toBe('readonly');
    });
});
