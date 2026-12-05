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

import { SubscriptionsTable } from './subscriptions-table';

const page = {
    data: [
        {
            id: 'sub-1',
            userId: 'u1',
            userEmail: 'ali@avyra.test',
            plan: 'studio',
            status: 'active',
            currentPeriodStart: '2026-11-05T00:00:00.000Z',
            currentPeriodEnd: '2026-12-05T00:00:00.000Z',
            cancelAtPeriodEnd: true,
            stripeCustomerId: 'cus_1',
            stripeSubscriptionId: 'sub_1',
            stripePriceId: 'price_1',
            managedByStripe: true,
        },
        {
            id: 'sub-2',
            userId: 'u2',
            userEmail: 'qa@avyra.test',
            plan: 'starter',
            status: 'canceled',
            currentPeriodStart: null,
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false,
            stripeCustomerId: null,
            stripeSubscriptionId: null,
            stripePriceId: null,
            managedByStripe: false,
        },
    ],
    meta: { page: 1, limit: 50, total: 2, totalPages: 1, hasNextPage: false, hasPrevPage: false },
};

const renderTable = (input = page) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <SubscriptionsTable page={input} />
        </NextIntlClientProvider>
    );

describe('SubscriptionsTable', () => {
    it('shows the account, plan and billing state', () => {
        renderTable();

        expect(screen.getByText('ali@avyra.test')).toBeInTheDocument();
        expect(screen.getByText('studio')).toBeInTheDocument();
        expect(screen.getByText('Billed by Stripe')).toBeInTheDocument();
    });

    it('calls out a subscription that ends at the period end', () => {
        renderTable();

        expect(screen.getByText('Cancels at period end')).toBeInTheDocument();
    });

    it('says an account has no Stripe subscription rather than leaving the cell empty', () => {
        renderTable();

        expect(screen.getByText('No Stripe subscription')).toBeInTheDocument();
    });

    it('renders the empty state rather than an empty table', () => {
        renderTable({ data: [], meta: page.meta });

        expect(screen.getByText('No subscriptions match this filter')).toBeInTheDocument();
    });
});
