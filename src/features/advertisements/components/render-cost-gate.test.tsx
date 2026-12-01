// @vitest-environment jsdom
/**
 * A render consumes plan allowance (and credits once priced). These tests prove the cost is shown from the
 * server's numbers before the click, that a second explicit confirmation is needed, and that an unconfirmed
 * cost keeps the action blocked.
 */
import * as React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import arAdvertisements from '../../../../messages/ar/advertisements.json';
import { RenderCostGate } from './render-cost-gate';

const mock = vi.hoisted(() => ({
    estimate: { isLoading: false, data: undefined as unknown },
    summary: { isSuccess: false, data: undefined as unknown },
}));

vi.mock('@/features/billing/hooks/use-billing', () => ({
    useCreditEstimate: () => mock.estimate,
    useBillingSummary: () => mock.summary,
}));

const onConfirm = vi.fn();
const mount = (props: Partial<React.ComponentProps<typeof RenderCostGate>> = {}, ar = false) =>
    render(
        <NextIntlClientProvider locale={ar ? 'ar' : 'en'} messages={{ advertisements: ar ? arAdvertisements : enAdvertisements }}>
            <RenderCostGate label="Start render" pendingLabel="Queueing" pending={false} disabled={false} onConfirm={onConfirm} {...props} />
        </NextIntlClientProvider>
    );

const priced = (pricePending: boolean, creditCost = 0) => ({ isLoading: false, data: { op: 'ads.render', creditCost, pricePending, version: 'v', unit: 'per_second' } });
const plan = (used: number | null, limit = 3) => ({
    isSuccess: true,
    data: { quota: { 'ads.render': limit }, usage: used === null ? [] : [{ feature: 'ads.render', used }] },
});

beforeEach(() => {
    mock.estimate = priced(true);
    mock.summary = plan(1);
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('RenderCostGate', () => {
    it('shows the allowance and the unpublished-price wording before any click', () => {
        mount();
        expect(screen.getByText(/uses 1 render from your plan \(1 of 3 used this period\)/)).toBeInTheDocument();
        expect(screen.getByText(/No credit price is published yet/)).toBeInTheDocument();
        expect(screen.getByText(/not a promise that renders stay free/)).toBeInTheDocument();
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('treats a missing usage row as zero used', () => {
        mock.summary = plan(null);
        mount();
        expect(screen.getByText(/0 of 3 used/)).toBeInTheDocument();
    });

    it('needs a second explicit confirmation, and Not now backs out without acting', () => {
        mount();
        fireEvent.click(screen.getByRole('button', { name: 'Start render' }));
        expect(onConfirm).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: enAdvertisements.render.cost.cancel }));
        expect(onConfirm).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Start render' }));
        fireEvent.click(screen.getByRole('button', { name: enAdvertisements.render.cost.confirm }));
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('states the credit amount when the server reports a published price', () => {
        mock.estimate = priced(false, 12);
        mount();
        expect(screen.getByText('This render holds 12 credits.')).toBeInTheDocument();
        expect(screen.queryByText(/No credit price is published/)).not.toBeInTheDocument();
    });

    it('keeps the action blocked and says so when the server cannot confirm the cost', () => {
        mock.estimate = { isLoading: false, data: undefined };
        mount();
        expect(screen.getByText(enAdvertisements.render.cost.unknown)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Start render' })).toBeDisabled();
    });

    it('stays blocked while the quote is loading', () => {
        mock.estimate = { isLoading: true, data: undefined };
        mount();
        expect(screen.getByRole('button', { name: 'Start render' })).toBeDisabled();
    });

    it('says the remaining count is unknown rather than inventing one', () => {
        mock.summary = { isSuccess: false, data: undefined };
        mount();
        expect(screen.getByText(enAdvertisements.render.cost.allowanceUnknown)).toBeInTheDocument();
    });

    it('renders the Arabic disclosure', () => {
        mount({}, true);
        expect(screen.getByText(/1 من 3|\(1 من 3/)).toBeInTheDocument();
    });
});
