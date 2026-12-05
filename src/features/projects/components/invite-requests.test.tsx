// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enProjects from '../../../../messages/en/projects.json';
import { InviteRequests } from './invite-requests';

const mocks = vi.hoisted(() => ({
    invites: { data: [] as unknown[], isLoading: false },
    answer: vi.fn(),
    push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
}));

vi.mock('../hooks/use-collaboration', () => ({
    useMyInvites: () => mocks.invites,
    useAnswerInvite: () => ({ mutate: mocks.answer, isPending: false }),
}));

const renderCard = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ projects: enProjects }}>
            <InviteRequests />
        </NextIntlClientProvider>
    );

describe('InviteRequests', () => {
    beforeEach(() => {
        mocks.answer.mockReset();
        mocks.push.mockReset();
        mocks.invites = { data: [], isLoading: false };
    });
    afterEach(cleanup);

    it('renders nothing when nobody has invited the person', () => {
        const { container } = renderCard();
        expect(container.innerHTML).toBe('');
    });

    it('shows the project and lets the person accept', () => {
        mocks.invites = {
            data: [
                {
                    id: 'i1',
                    projectId: 'p1',
                    projectTitle: 'Desert folklore',
                    role: 'editor',
                    invitedByName: 'Omar',
                    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
                },
            ],
            isLoading: false,
        };
        renderCard();

        expect(screen.getByText('Desert folklore')).toBeTruthy();
        expect(screen.getByText(/From Omar, as/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /accept/i }));
        expect(mocks.answer.mock.calls[0][0]).toEqual({ inviteId: 'i1', answer: 'accept' });
    });

    it('lets the person decline without joining', () => {
        mocks.invites = {
            data: [
                {
                    id: 'i2',
                    projectId: 'p2',
                    projectTitle: 'Other project',
                    role: 'viewer',
                    invitedByName: 'Ghada',
                    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
                },
            ],
            isLoading: false,
        };
        renderCard();

        fireEvent.click(screen.getByRole('button', { name: /decline/i }));
        expect(mocks.answer.mock.calls[0][0]).toEqual({ inviteId: 'i2', answer: 'decline' });
    });
});
