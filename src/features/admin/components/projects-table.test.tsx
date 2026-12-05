// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdmin from '../../../../messages/en/admin.json';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

import { ProjectsTable } from './projects-table';

const page = {
    data: [
        {
            id: '6b12e5c9ddfee5538766cced',
            title: 'Long render QA 3600 path',
            owner: { id: 'u1', email: 'alihak31328+avyraqa1@gmail.com' },
            platform: 'youtube',
            status: 'processing',
            isDeleted: false,
            createdAt: '2026-12-05T08:00:00.000Z',
            updatedAt: '2026-12-05T09:00:00.000Z',
            counts: { assets: 4, scripts: 1, thumbnails: 2, audio: 3 },
        },
        {
            id: '6b12e5c9ddfee5538766cc99',
            title: '',
            owner: null,
            platform: 'tiktok',
            status: 'archived',
            isDeleted: true,
            createdAt: '2026-12-01T08:00:00.000Z',
            updatedAt: '2026-12-01T08:00:00.000Z',
            counts: { assets: 0, scripts: 0, thumbnails: 0, audio: 0 },
        },
    ],
    meta: { page: 1, limit: 50, total: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
};

const renderTable = (input = page) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <ProjectsTable page={input} />
        </NextIntlClientProvider>
    );

describe('ProjectsTable', () => {
    it('shows the project, its owner and what it has produced', () => {
        renderTable();

        expect(screen.getByText('Long render QA 3600 path')).toBeInTheDocument();
        expect(screen.getByText('alihak31328+avyraqa1@gmail.com')).toBeInTheDocument();
        expect(
            screen.getByText('4 assets, 1 scripts, 3 audio, 2 thumbnails')
        ).toBeInTheDocument();
    });

    it('falls back to the id and says when a project has no owner', () => {
        renderTable();

        expect(screen.getByText('6b12e5c9ddfee5538766cc99')).toBeInTheDocument();
        expect(screen.getByText('No owner')).toBeInTheDocument();
    });

    it('marks a deleted project instead of hiding it', () => {
        renderTable();

        expect(screen.getByText('Deleted')).toBeInTheDocument();
    });

    it('renders the empty state rather than an empty table', () => {
        renderTable({ data: [], meta: page.meta });

        expect(screen.getByText('No projects match this filter')).toBeInTheDocument();
    });
});
