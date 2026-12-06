// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { WorkspaceIntlProvider } from '../../../../../tests/helpers/workspace-intl';
import type {
    ExportEstimate,
    ExportRecordView,
} from '@/features/projects/services/export.service';
import { ProjectExport } from './project-export';

const mocks = vi.hoisted(() => ({
    estimate: vi.fn(),
    history: vi.fn(),
    download: vi.fn(),
    setAllowance: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
}));

vi.mock('@/features/projects/services/export.service', async () => {
    const actual = await vi.importActual<
        typeof import('@/features/projects/services/export.service')
    >('@/features/projects/services/export.service');
    return {
        ...actual,
        exportService: {
            estimate: (projectId: string, scope: string) => mocks.estimate(projectId, scope),
            history: (projectId: string) => mocks.history(projectId),
            download: (projectId: string, scope: string, key: string) =>
                mocks.download(projectId, scope, key),
            setAllowance: (projectId: string, limit: number | null) =>
                mocks.setAllowance(projectId, limit),
        },
    };
});

vi.mock('@/lib/toast', () => ({
    toast: { success: (...args: unknown[]) => mocks.toastSuccess(...args), error: (...args: unknown[]) => mocks.toastError(...args) },
}));

const estimate = (overrides: Partial<ExportEstimate> = {}): ExportEstimate => ({
    scope: 'full',
    estimateBytes: 4_096,
    creditCost: 0,
    pricePending: false,
    plan: 'starter',
    capBytes: 107_374_182,
    nothingToExport: false,
    allowance: { used: 0, limit: 1, remaining: 1 },
    canExport: true,
    blockedReason: null,
    ...overrides,
});

const record = (overrides: Partial<ExportRecordView> = {}): ExportRecordView => ({
    id: 'record-1',
    scope: 'full',
    status: 'completed',
    creditCost: 0,
    estimateBytes: 4_096,
    startedAt: '2026-11-05T09:00:00.000Z',
    completedAt: '2026-11-05T09:00:01.000Z',
    reason: null,
    manifestHash: 'abc123',
    ...overrides,
});

function renderExport(locale: 'en' | 'ar' = 'en', canManageAllowance = false) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    return render(
        <WorkspaceIntlProvider locale={locale}>
            <QueryClientProvider client={client}>
                <ProjectExport
                    projectId="project-1"
                    title="My Project"
                    canManageAllowance={canManageAllowance}
                />
            </QueryClientProvider>
        </WorkspaceIntlProvider>
    );
}

beforeEach(() => {
    mocks.estimate.mockResolvedValue(estimate());
    mocks.history.mockResolvedValue({ records: [], meta: { page: 1, limit: 10, total: 0 } });
    mocks.download.mockResolvedValue(new Blob(['PK']));
    mocks.setAllowance.mockResolvedValue({ used: 0, limit: 5, remaining: 5, source: 'manual', planLimit: 1 });
    vi.stubGlobal('URL', {
        ...URL,
        createObjectURL: () => 'blob:mock',
        revokeObjectURL: () => undefined,
    });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe('project export', () => {
    it('shows the server estimate before the download button', async () => {
        renderExport();

        expect(await screen.findByText(/4 KB/, {}, { timeout: 5000 })).toBeTruthy();
        expect(await screen.findByText(/1 of 1 free export left/, {}, { timeout: 5000 })).toBeTruthy();
        expect(screen.getByRole('button', { name: /export/i })).toBeEnabled();
    });

    it('disables the export and explains when the free allowance is spent', async () => {
        mocks.estimate.mockResolvedValue(
            estimate({
                canExport: false,
                blockedReason: 'allowance_reached',
                allowance: { used: 1, limit: 1, remaining: 0 },
            })
        );

        renderExport();

        expect(
            await screen.findByText(/you have used your 1 free export for this project/i)
        ).toBeTruthy();
        expect(screen.getByRole('button', { name: /export/i })).toBeDisabled();
    });

    it('disables the export and explains while the paid price is pending', async () => {
        mocks.estimate.mockResolvedValue(
            estimate({
                plan: 'pro',
                pricePending: true,
                canExport: false,
                blockedReason: 'pricing_pending',
                allowance: { used: 0, limit: null, remaining: null },
            })
        );

        renderExport();

        expect(
            await screen.findByText(/paid exports open once the export price is published/i)
        ).toBeTruthy();
        // The cost column renders `pending` until the price is published —
        // never a zero that reads like "free".
        expect(screen.getByText(/cost pending/i)).toBeTruthy();
        expect(screen.getByRole('button', { name: /export/i })).toBeDisabled();
    });

    it('lists the export history, including a failed export that cost nothing', async () => {
        mocks.history.mockResolvedValue({
            records: [
                record(),
                record({
                    id: 'record-2',
                    status: 'failed',
                    reason: 'cancelled',
                    startedAt: '2026-11-06T09:00:00.000Z',
                }),
            ],
            meta: { page: 1, limit: 10, total: 2 },
        });

        renderExport();

        expect(await screen.findByText('Export history', {}, { timeout: 5000 })).toBeTruthy();
        expect(screen.getByText('Completed')).toBeTruthy();
        expect(screen.getByText('Failed')).toBeTruthy();
        expect(screen.getByText(/cancelled — nothing was charged/i)).toBeTruthy();
    });

    it('says an export carried a degraded video, so the archive is not mistaken for a clean one', async () => {
        mocks.history.mockResolvedValue({
            records: [
                record({
                    id: 'record-degraded',
                    degraded: true,
                    degradationReasons: ['One photo answers four scenes.'],
                }),
                record({ id: 'record-clean' }),
            ],
            meta: { page: 1, limit: 10, total: 2 },
        });

        renderExport();

        expect(await screen.findByText('Export history', {}, { timeout: 5000 })).toBeTruthy();
        expect(
            screen.getByText(/The video in this export used degraded photos\. One photo answers four scenes\./)
        ).toBeTruthy();
        // The clean export in the same list says nothing about degradation.
        expect(screen.getAllByText(/used degraded photos/)).toHaveLength(1);
    });

    it('localizes export-history scopes using the workspace catalog', async () => {
        mocks.history.mockResolvedValue({
            records: [record({ scope: 'seo' })],
            meta: { page: 1, limit: 10, total: 1 },
        });

        renderExport('ar');

        expect(await screen.findByText('سجل التصدير', {}, { timeout: 5000 })).toBeTruthy();
        // Once in the scope selector, once in the localized history row.
        expect(screen.getAllByText('تحليل مُحسّنات محرّكات البحث')).toHaveLength(2);
        expect(screen.queryByText('seo')).toBeNull();
    });

    it('surfaces a refused export as a message, not a crash', async () => {
        const { ApiError } = await import('@/lib/api-error');
        mocks.download.mockRejectedValue(
            new ApiError({
                code: 'EXPORT_ALLOWANCE_REACHED',
                message: 'EXPORT_ALLOWANCE_REACHED: this project has used its 1 free export(s).',
                status: 409,
            })
        );

        renderExport();

        // The button stays disabled until the server's estimate arrives.
        expect(await screen.findByText(/4 KB/, {}, { timeout: 5000 })).toBeTruthy();
        const button = screen.getByRole('button', { name: /export/i });
        fireEvent.click(button);

        await vi.waitFor(() => {
            expect(mocks.toastError).toHaveBeenCalledWith(
                expect.stringContaining('free export')
            );
        });
    });

    it('lets the owner change the allowance, and saves the number the server accepts', async () => {
        renderExport('en', true);

        expect(await screen.findByLabelText(/allowed exports/i, {}, { timeout: 5000 })).toBeTruthy();
        const input = screen.getByLabelText(/allowed exports/i) as HTMLInputElement;
        expect(input.value).toBe('1');

        fireEvent.change(input, { target: { value: '5' } });
        fireEvent.click(screen.getByRole('button', { name: /^save$/i }));

        await vi.waitFor(() => {
            expect(mocks.setAllowance).toHaveBeenCalledWith('project-1', 5);
        });
        await vi.waitFor(() => {
            expect(mocks.toastSuccess).toHaveBeenCalledWith('Export allowance updated');
        });
    });

    it('offers a way back to the plan default only when a number was set', async () => {
        mocks.estimate.mockResolvedValue(
            estimate({
                allowance: { used: 2, limit: 5, remaining: 3, source: 'manual', planLimit: 1 },
            })
        );

        renderExport('en', true);

        const reset = await screen.findByRole('button', { name: /use plan default/i }, { timeout: 5000 });
        fireEvent.click(reset);

        await vi.waitFor(() => {
            expect(mocks.setAllowance).toHaveBeenCalledWith('project-1', null);
        });
    });

    it('shows no allowance editor to someone who does not own the project, or on a priced plan', async () => {
        // Not the owner.
        renderExport('en', false);
        expect(await screen.findByText(/4 KB/, {}, { timeout: 5000 })).toBeTruthy();
        expect(screen.queryByLabelText(/allowed exports/i)).toBeNull();
        cleanup();

        // Priced plan: there is no allowance number to edit.
        mocks.estimate.mockResolvedValue(
            estimate({
                plan: 'pro',
                allowance: { used: 0, limit: null, remaining: null },
            })
        );
        renderExport('en', true);
        expect(await screen.findByText(/4 KB/, {}, { timeout: 5000 })).toBeTruthy();
        expect(screen.queryByLabelText(/allowed exports/i)).toBeNull();
    });
});
