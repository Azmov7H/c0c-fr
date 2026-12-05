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

import { AuditLogsTable } from './audit-logs-table';

const page = {
    data: [
        {
            id: 'audit-1',
            action: 'admin.user.role.changed',
            actor: { id: 'u1', email: 'admin@avyra.test', role: 'admin' },
            targetId: 'u2',
            projectId: null,
            reason: 'promoted after review',
            outcome: 'success',
            requestId: 'req-9f2',
            ip: '203.0.113.7',
            createdAt: '2026-12-05T09:33:53.000Z',
        },
        {
            id: 'audit-2',
            action: 'admin.render.cancel',
            actor: null,
            targetId: null,
            projectId: '6b12e5c9ddfee5538766cced',
            reason: null,
            outcome: 'failed',
            requestId: null,
            ip: null,
            createdAt: '2026-12-05T08:00:00.000Z',
        },
    ],
    meta: { page: 1, limit: 50, total: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
};

const renderTable = (input = page) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <AuditLogsTable page={input} />
        </NextIntlClientProvider>
    );

describe('AuditLogsTable', () => {
    it('shows the action, the actor and the reason for a privileged write', () => {
        renderTable();

        expect(screen.getByText('admin.user.role.changed')).toBeInTheDocument();
        expect(screen.getByText('admin@avyra.test')).toBeInTheDocument();
        expect(screen.getByText('promoted after review')).toBeInTheDocument();
        expect(screen.getByText('req-9f2')).toBeInTheDocument();
    });

    it('names what it does not know instead of leaving the cell blank', () => {
        renderTable();

        expect(screen.getByText('Unknown actor')).toBeInTheDocument();
        expect(screen.getByText('No reason recorded')).toBeInTheDocument();
    });

    it('shows the project when the entry has no target id', () => {
        renderTable();

        expect(screen.getByText('6b12e5c9ddfee5538766cced')).toBeInTheDocument();
    });

    it('renders the empty state rather than an empty table', () => {
        renderTable({ data: [], meta: page.meta });

        expect(screen.getByText('No audit entries match this filter')).toBeInTheDocument();
    });
});
