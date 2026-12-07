// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enPricing from '../../../../messages/en/pricing.json';
import { PlanChooser } from './plan-chooser';
import type { BillingSummary } from '../types';

vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const summary = (overrides: Partial<BillingSummary> = {}): BillingSummary => ({
    plan: 'starter',
    features: [],
    quota: {},
    concurrentGenerations: 1,
    usage: [],
    renewalDate: null,
    cancelAtPeriodEnd: false,
    status: null,
    managedByStripe: false,
    ...overrides,
});

const renderChooser = (props: {
    pendingPlan?: 'pro' | 'studio' | null;
    plan?: BillingSummary['plan'];
}) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ pricing: enPricing }}>
            <PlanChooser
                summary={summary({ plan: props.plan ?? 'starter' })}
                checkoutPending={Boolean(props.pendingPlan)}
                portalPending={false}
                pendingPlan={props.pendingPlan ?? null}
                onCheckout={vi.fn()}
                onPortal={vi.fn()}
            />
        </NextIntlClientProvider>
    );

describe('the plan chooser', () => {
    afterEach(cleanup);

    it('relabels only the plan whose checkout was started', () => {
        renderChooser({ pendingPlan: 'pro' });

        const pending = screen.getAllByRole('button', { name: /opening checkout/i });
        expect(pending).toHaveLength(1);
        expect(pending[0].getAttribute('aria-busy')).toBe('true');

        const other = screen.getByRole('button', { name: /upgrade to studio/i });
        expect(other.getAttribute('aria-busy')).toBe('false');
        // Nothing is clickable twice while a checkout is opening.
        expect((other as HTMLButtonElement).disabled).toBe(true);
    });

    it('offers no action on the plan the account is already on', () => {
        renderChooser({ plan: 'pro' });

        expect(screen.queryByRole('button', { name: /upgrade to pro/i })).toBeNull();
        expect(screen.getByText('Current')).toBeTruthy();
    });
});
