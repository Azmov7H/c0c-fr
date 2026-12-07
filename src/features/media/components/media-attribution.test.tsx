// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import { MediaAttribution } from './media-attribution';
import enMedia from '../../../../messages/en/media.json';
import arMedia from '../../../../messages/ar/media.json';

/** The catalog per locale, so the test never compares a locale against a literal. */
const CATALOGS = { en: enMedia, ar: arMedia } as const;

const renderWith = (metadata: Record<string, unknown> | undefined, locale: 'en' | 'ar' = 'en') =>
    render(
        <NextIntlClientProvider locale={locale} messages={{ media: CATALOGS[locale] }}>
            <MediaAttribution metadata={metadata} />
        </NextIntlClientProvider>
    );

/**
 * A stored image owes the credit of the source it came from. Unsplash names a photographer,
 * Wikimedia Commons names an author and a license, and a surface must not show one as the other.
 */
describe('media attribution', () => {
    it('credits a Commons file with its author, license and file page', () => {
        renderWith({
            provider: 'wikimedia',
            author: 'Ahmed Hassan',
            license: 'CC BY-SA 4.0',
            pageUrl: 'https://commons.wikimedia.org/wiki/File:Salawa.jpg',
            commonsTitle: 'File:Salawa.jpg',
        });
        expect(screen.getByText('Ahmed Hassan')).toBeTruthy();
        expect(screen.getByText('CC BY-SA 4.0')).toBeTruthy();
        const link = screen.getByText('via Wikimedia Commons').closest('a');
        expect(link?.getAttribute('href')).toBe('https://commons.wikimedia.org/wiki/File:Salawa.jpg');
    });

    it('falls back to named defaults when the file carries no author or license', () => {
        renderWith({ provider: 'wikimedia', commonsTitle: 'File:Desert.png' });
        expect(screen.getByText('Wikimedia Commons contributor')).toBeTruthy();
        expect(screen.getByText('license on the file page')).toBeTruthy();
    });

    it('still credits an Unsplash photo the way Unsplash requires', () => {
        renderWith({
            source: 'unsplash',
            photoId: 'abc123',
            imageUrl: 'https://images.unsplash.com/x',
            photographerName: 'Sara Ali',
            photoPageUrl: 'https://unsplash.com/photos/abc123',
        });
        expect(screen.getByText('Sara Ali')).toBeTruthy();
        expect(screen.getByText('Unsplash')).toBeTruthy();
    });

    it('renders nothing for an asset with no credit to give', () => {
        const { container } = renderWith({ provider: 'generated' });
        expect(container.textContent).toBe('');
    });
});
