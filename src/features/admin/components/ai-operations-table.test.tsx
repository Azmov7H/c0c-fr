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

import { AiOperationsTable } from './ai-operations-table';

const page = {
    data: [
        {
            id: 'op-1',
            source: 'ai_request',
            operation: 'ads.motion.generate',
            status: 'failed',
            provider: 'nvidia',
            model: 'nemotron-3.5',
            userId: 'u1',
            projectId: '6b12e5c9ddfee5538766cced',
            createdAt: '2026-12-05T10:02:00.000Z',
            startedAt: '2026-12-05T10:02:00.000Z',
            finishedAt: '2026-12-05T10:04:30.000Z',
            latencyMs: 150464,
            estimatedCredits: 1,
            settledCredits: null,
            errorCode: 'malformed_response',
            errorMessage: 'NVIDIA JSON response failed to parse',
            inputTokens: 900,
            outputTokens: 4000,
            totalTokens: 4900,
            providerCalls: 3,
            jobId: null,
        },
        {
            id: 'op-2',
            source: 'generation_job',
            operation: 'voiceover.synthesize',
            status: 'completed',
            provider: 'alibaba',
            model: null,
            userId: 'u1',
            projectId: null,
            createdAt: '2026-12-05T09:00:00.000Z',
            startedAt: null,
            finishedAt: null,
            latencyMs: null,
            estimatedCredits: 2,
            settledCredits: 1,
            errorCode: null,
            errorMessage: null,
            inputTokens: null,
            outputTokens: null,
            totalTokens: null,
            providerCalls: null,
            jobId: 'job-1',
        },
    ],
    meta: { page: 1, limit: 50, total: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
};

const renderTable = (input = page) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <AiOperationsTable page={input} />
        </NextIntlClientProvider>
    );

describe('AiOperationsTable', () => {
    it('names the operation, its provider and the latency', () => {
        renderTable();

        expect(screen.getByText('ads.motion.generate')).toBeInTheDocument();
        expect(screen.getByText('nvidia')).toBeInTheDocument();
        expect(screen.getByText('150464ms')).toBeInTheDocument();
    });

    it('shows the error a failed operation left', () => {
        renderTable();

        expect(
            screen.getByText('malformed_response: NVIDIA JSON response failed to parse')
        ).toBeInTheDocument();
    });

    it('shows token counts when the provider reported them', () => {
        renderTable();

        expect(screen.getByText('4900 (900/4000)')).toBeInTheDocument();
    });

    it('renders the empty state rather than an empty table', () => {
        renderTable({ data: [], meta: page.meta });

        expect(screen.getByText('No operations match this filter')).toBeInTheDocument();
    });
});
