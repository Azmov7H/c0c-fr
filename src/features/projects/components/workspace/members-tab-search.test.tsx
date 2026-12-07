// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

import { render, WorkspaceIntlProvider } from '../../../../../tests/helpers/workspace-intl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { MembersTab } from './members-tab';

const mocks = vi.hoisted(() => ({
    members: {
        data: {
            projectId: 'p1',
            owner: {
                userId: 'u1',
                role: 'owner' as const,
                user: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', avatar: null },
            },
            members: [],
            memberLimit: 5,
            usedSlots: 0,
        },
        isLoading: false,
        error: null,
        refetch: vi.fn(),
    },
    invites: { data: [], isLoading: false, refetch: vi.fn() },
    people: [
        { id: 'u3', name: 'Katherine Johnson', avatar: null, emailHint: 'k...@example.com' },
    ],
    create: vi.fn(),
}));

vi.mock('@/store/auth-store', () => ({
    useAuthStore: (selector: (state: { user: { id: string } }) => unknown) =>
        selector({ user: { id: 'u1' } }),
}));

vi.mock('@/features/teams/hooks/use-teams', () => ({
    useTeams: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('../../hooks/use-collaboration', () => {
    const mutation = () => ({ mutate: vi.fn(), isPending: false });
    return {
        useProjectMembers: () => mocks.members,
        useProjectInvites: () => mocks.invites,
        usePeopleSearch: (query: string) =>
            query.trim().length >= 2 ? { data: mocks.people, isLoading: false } : { data: [], isLoading: false },
        useUpdateMemberRole: mutation,
        useRemoveMember: mutation,
        useCreateInvite: () => ({ mutate: mocks.create, isPending: false }),
        useRevokeInvite: mutation,
    };
});

const renderTab = () =>
    render(
        <WorkspaceIntlProvider>
            <TooltipProvider>
                <MembersTab projectId="p1" role="owner" />
            </TooltipProvider>
        </WorkspaceIntlProvider>
    );

describe('MembersTab invites a person, not an address', () => {
    afterEach(cleanup);

    it('finds a registered person and invites them by id', async () => {
        renderTab();

        fireEvent.change(screen.getByLabelText('Find a person'), {
            target: { value: 'Kath' },
        });

        await waitFor(() => expect(screen.getByText('Katherine Johnson')).toBeTruthy());

        fireEvent.click(screen.getByRole('button', { name: /select/i }));

        // Picking someone replaces the search with a chip, and the invite now
        // carries the person's id — the address never leaves the server.
        expect(screen.queryByLabelText('Find a person')).toBeNull();
        expect(screen.getByLabelText('Clear the selected person')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /create invite/i }));

        await waitFor(() => expect(mocks.create).toHaveBeenCalled());
        expect(mocks.create.mock.calls[0][0]).toEqual({ userId: 'u3', role: 'editor' });
    });

    it('keeps the address field for someone without an account', () => {
        renderTab();

        fireEvent.click(screen.getByRole('button', { name: /invite by email instead/i }));

        expect(screen.getByLabelText('Email address')).toBeTruthy();
    });
});
