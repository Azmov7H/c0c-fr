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

import { PreparationsTable } from './preparations-table';

const page = {
    data: [
        {
            id: 'prep-1',
            projectId: '6b12e5c9ddfee5538766cced',
            title: 'Stalled narration',
            status: 'processing',
            lastError: '',
            updatedAt: '2026-12-05T09:33:53.000Z',
            resources: [
                {
                    kind: 'voiceover',
                    status: 'failed',
                    attempts: 29,
                    errorCode: 'VOICE_MERGE_FAILED',
                    errorMessage: 'ffmpeg is not available',
                    updatedAt: '2026-12-05T09:33:53.000Z',
                },
            ],
        },
    ],
    meta: { page: 1, limit: 50, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
};

describe('PreparationsTable', () => {
    it('shows each step with its attempts and the run it belongs to', () => {
        render(
            <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
                <PreparationsTable page={page} />
            </NextIntlClientProvider>,
        );
        expect(screen.getByText('Stalled narration')).toBeTruthy();
        expect(screen.getByText('Voice-over')).toBeTruthy();
        expect(screen.getByText('29 attempts')).toBeTruthy();
        expect(screen.getByText('failed')).toBeTruthy();
        expect(screen.getByText('processing')).toBeTruthy();
    });

    it('says so when a run has no error to show', () => {
        render(
            <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
                <PreparationsTable page={page} />
            </NextIntlClientProvider>,
        );
        expect(screen.getByText('No error')).toBeTruthy();
    });

    it('renders the empty state when nothing matches the filter', () => {
        render(
            <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
                <PreparationsTable
                    page={{ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false } }}
                />
            </NextIntlClientProvider>,
        );
        expect(screen.getByText('No preparation runs match this filter')).toBeTruthy();
    });
});
