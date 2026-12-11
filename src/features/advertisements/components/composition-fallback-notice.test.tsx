// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { CompositionFallbackNotice } from './composition-fallback-notice';

const renderNotice = (reason: Parameters<typeof CompositionFallbackNotice>[0]['reason']) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <CompositionFallbackNotice reason={reason} />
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
