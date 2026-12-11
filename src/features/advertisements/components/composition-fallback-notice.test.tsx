// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { CompositionFallbackNotice } from './composition-fallback-notice';

const renderNotice = (
    reason: Parameters<typeof CompositionFallbackNotice>[0]['reason'],
    generatedBy?: Parameters<typeof CompositionFallbackNotice>[0]['generatedBy']
) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <CompositionFallbackNotice reason={reason} generatedBy={generatedBy} />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
});

describe('CompositionFallbackNotice', () => {
    it('renders nothing when the composition came from the planner', () => {
        const { container } = renderNotice(null);

        expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing for an empty or blank reason', () => {
        const { container } = renderNotice('   ');

        expect(container).toBeEmptyDOMElement();
    });

    it('says in plain language that the platform drew the scenes', () => {
        renderNotice('AI provider is unavailable');

        expect(screen.getByRole('status')).toBeVisible();
        expect(screen.getByText(enAdvertisements.composition.fallbackTitle)).toBeVisible();
        expect(screen.getByText(enAdvertisements.composition.fallbackBody)).toBeVisible();
    });

    it('says nothing when the planner wrote the composition, even with a reason left on the record', () => {
        // The reason is only cleared by the API from now on; a composition the planner wrote is
        // never platform-drawn, so a leftover reason must not produce the notice.
        const { container } = renderNotice('AI provider is unavailable', 'ai');

        expect(container).toBeEmptyDOMElement();
    });

    it('says the platform drew the scenes when the record says so, with no reason text', () => {
        renderNotice(null, 'fallback');

        expect(screen.getByText(enAdvertisements.composition.fallbackTitle)).toBeVisible();
    });

    it('keeps the provider reason visible as the technical detail', () => {
        renderNotice('AI provider is unavailable');

        expect(
            screen.getByText(
                enAdvertisements.composition.fallbackTechnical.replace(
                    '{reason}',
                    'AI provider is unavailable'
                )
            )
        ).toBeVisible();
    });
});
