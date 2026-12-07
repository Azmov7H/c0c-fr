// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enBilling from '../../../../messages/en/billing.json';
import enPricing from '../../../../messages/en/pricing.json';
import { UsageSummary } from './usage-summary';
import type { BillingSummary, UsageRow } from '../types';

vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const row = (overrides: Partial<UsageRow> = {}): UsageRow => ({
    feature: 'ai.generation',
    month: '2026-12',
    used: 0,
    limit: 0,
    remaining: 0,
    resetAt: '2026-12-31T00:00:00.000Z',
    ...overrides,
});

const summary = (rows: UsageRow[], quota: Record<string, number | null> = {}): BillingSummary => ({
    plan: 'starter',
    features: [],
    quota,
    concurrentGenerations: 1,
    usage: rows,
    renewalDate: '2026-12-31T00:00:00.000Z',
    cancelAtPeriodEnd: false,
    status: null,
    managedByStripe: false,
});

const renderSummary = (value: BillingSummary) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ billing: enBilling, pricing: enPricing }}>
            <UsageSummary summary={value} />
        </NextIntlClientProvider>
    );

describe('the usage panel', () => {
    afterEach(cleanup);

    it('says a zero quota is not included, not that it was used up', () => {
        renderSummary(summary([row({ used: 0, limit: 0 })]));

        expect(screen.getByText('Not included in your current plan.')).toBeTruthy();
        expect(screen.queryByText(/Quota reached/)).toBeNull();
        expect(screen.queryByRole('progressbar')).toBeNull();
    });

    it('says an uncapped resource has no cap and draws no bar', () => {
        renderSummary(summary([row({ used: 12, limit: null, remaining: null })]));

        expect(screen.getByText('No cap on this resource.')).toBeTruthy();
        expect(screen.queryByRole('progressbar')).toBeNull();
    });

    it('draws a bar and a percentage for a real limit', () => {
        renderSummary(summary([row({ used: 5, limit: 10, remaining: 5 })]));

        expect(screen.getByRole('progressbar')).toBeTruthy();
        expect(screen.getByText('50% used')).toBeTruthy();
        expect(screen.queryByText('Not included in your current plan.')).toBeNull();
    });

    it('warns only when a real limit is actually reached', () => {
        renderSummary(summary([row({ used: 10, limit: 10, remaining: 0 })]));

        expect(screen.getByText(/Quota reached/)).toBeTruthy();
    });
});
