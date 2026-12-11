// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import arAdvertisements from '../../../../messages/ar/advertisements.json';
import { CaptionsTimingNotice } from './captions-timing-notice';
import type { AudioAnalysis } from '../types';

const analysis = (wordTimingSource: AudioAnalysis['wordTimingSource']): AudioAnalysis => ({
    totalDurationSec: 50.85,
    durationSource: 'probe',
    segments: [],
    wordTimings: [],
    wordTimingSource,
});

const renderNotice = (value: AudioAnalysis | null, locale: 'en' | 'ar' = 'en') =>
    render(
        <NextIntlClientProvider
            locale={locale}
            messages={{ advertisements: locale === 'ar' ? arAdvertisements : enAdvertisements }}
        >
            <CaptionsTimingNotice analysis={value} />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
});

describe('CaptionsTimingNotice', () => {
    it('says nothing when the words were measured against the voice', () => {
        const { container } = renderNotice(analysis('measured-alignment'));

        expect(container).toBeEmptyDOMElement();
    });

    it('says so when the words sit on estimated times', () => {
        renderNotice(analysis('measured'));

        expect(screen.getByRole('status')).toHaveTextContent(/estimated timing/i);
    });

    it('says so when the narration was never measured at all', () => {
        renderNotice(analysis(undefined));

        expect(screen.getByRole('status')).toBeInTheDocument();
    });

    it('says nothing at all when there is no narration', () => {
        const { container } = renderNotice(null);

        expect(container).toBeEmptyDOMElement();
    });

    it('uses the same words in Arabic that the panel shows', () => {
        renderNotice(analysis(undefined), 'ar');

        expect(screen.getByRole('status')).toHaveTextContent('مش مقيس على الصوت');
    });
});
