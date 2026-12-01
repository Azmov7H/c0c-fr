// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enCommon from '../../../../messages/en/common.json';
import { HeaderCredits } from './header-credits';

const state = vi.hoisted(() => ({ data: undefined as unknown }));

vi.mock('../hooks/use-billing', () => ({
    useBillingSummary: () => ({ data: state.data }),
}));

const view = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ common: enCommon }}>
            <HeaderCredits />
        </NextIntlClientProvider>
    );

afterEach(() => cleanup());

describe('HeaderCredits', () => {
    it('shows the server remaining count and links to billing', () => {
        state.data = {
            quota: { 'ai.generation': 100 },
            usage: [{ feature: 'ai.generation', used: 4, limit: 100, remaining: 96 }],
        };
        view();
        const link = screen.getByTestId('header-credits');
        expect(link.textContent).toContain('96 left');
        expect(link.getAttribute('href')).toBe('/settings/billing');
    });

    it('shows a plain label, not a made-up count, while unknown', () => {
        state.data = undefined;
        view();
        expect(screen.getByTestId('header-credits').textContent).toBe('Credits');
    });
});
