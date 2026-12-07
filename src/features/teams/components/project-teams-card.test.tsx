// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen } from '@testing-library/react';

import { render, WorkspaceIntlProvider } from '../../../../tests/helpers/workspace-intl';
import { ProjectTeamsCard } from './project-teams-card';

const mocks = vi.hoisted(() => ({
    projects: {
        data: {
            data: [
                { _id: 'p1', title: 'Launch film' },
                { _id: 'p2', title: 'Product ad' },
            ],
            total: 2,
            page: 1,
            limit: 100,
        },
        isLoading: false,
        error: null,
    },
    teams: {
        data: [
            {
                id: 't1',
                name: 'Launch crew',
                projectId: 'p1',
                members: [{ userId: 'u2' }, { userId: 'u3' }],
            },
            {
                id: 't2',
                name: 'Whole workspace',
                members: [{ userId: 'u1' }],
            },
        ],
        isLoading: false,
        error: null,
    },
}));

vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProjects: () => mocks.projects,
}));

vi.mock('../hooks/use-teams', () => ({
    useTeams: () => mocks.teams,
}));

const renderCard = () =>
    render(
        <WorkspaceIntlProvider>
            <ProjectTeamsCard />
        </WorkspaceIntlProvider>
    );

describe('ProjectTeamsCard', () => {
    beforeEach(() => {
        mocks.teams.data = [
            {
                id: 't1',
                name: 'Launch crew',
                projectId: 'p1',
                members: [{ userId: 'u2' }, { userId: 'u3' }],
            },
            {
                id: 't2',
                name: 'Whole workspace',
                members: [{ userId: 'u1' }],
            },
        ];
    });

    afterEach(cleanup);

    it('lists each project with its team and a link into the members tab', () => {
        renderCard();

        expect(screen.getByText('Launch film')).toBeTruthy();
        expect(screen.getByText('Product ad')).toBeTruthy();
        expect(screen.getByText('2 members')).toBeTruthy();

        const links = screen.getAllByRole('link');
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/projects/p1?tab=members',
            '/projects/p2?tab=members',
        ]);
    });

    it('marks a project with no team instead of borrowing another team', () => {
        renderCard();

        expect(screen.getByText('No team yet')).toBeTruthy();
    });

    it('leaves a workspace-wide team out of the project grouping', () => {
        renderCard();

        expect(screen.queryByText('Whole workspace')).toBeNull();
    });

    it('renders nothing when the account has no projects', () => {
        mocks.projects.data = { data: [], total: 0, page: 1, limit: 100 };
        const { container } = renderCard();

        expect(container.querySelector('ul')).toBeNull();
    });
});
