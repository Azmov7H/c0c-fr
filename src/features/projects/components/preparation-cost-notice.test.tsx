// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';

import enProjects from '../../../../messages/en/projects.json';
import { PreparationCostNotice } from './preparation-cost-notice';

const mocks = vi.hoisted(() => ({ get: vi.fn(), billing: undefined as unknown }));

vi.mock('@/services/api-client', () => ({ default: { get: mocks.get } }));
vi.mock('@/features/billing/hooks/use-billing', () => ({
    useBillingSummary: () => ({ data: mocks.billing }),
}));

const view = () =>
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
            <NextIntlClientProvider locale="en" messages={{ projects: enProjects }}>
                <PreparationCostNotice />
            </NextIntlClientProvider>
        </QueryClientProvider>
    );

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('PreparationCostNotice (#133)', () => {
    it('shows the server maximum and the remaining allowance before creation', async () => {
        mocks.get.mockResolvedValue({
            data: { data: { feature: 'ai.generation', unitsPerResource: 1, maxUnits: 6 } },
        });
        mocks.billing = {
            quota: { 'ai.generation': 100 },
            usage: [{ feature: 'ai.generation', used: 4, limit: 100, remaining: 96 }],
        };
        view();
        await waitFor(() =>
            expect(screen.getByTestId('preparation-cost-notice').textContent).toContain('up to 6 generations')
        );
        expect(screen.getByTestId('preparation-cost-notice').textContent).toContain('96 generations left');
        expect(mocks.get).toHaveBeenCalledWith('/preparation-cost');
    });

    it('still discloses the cost, without a number, when it cannot be read', async () => {
        mocks.get.mockRejectedValue(new Error('down'));
        mocks.billing = undefined;
        view();
        expect(screen.getByTestId('preparation-cost-notice').textContent).toContain(
            'uses generations from your plan'
        );
        expect(screen.getByTestId('preparation-cost-notice').textContent).not.toMatch(/\d/);
    });
});
