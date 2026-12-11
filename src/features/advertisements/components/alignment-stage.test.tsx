// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import arAdvertisements from '../../../../messages/ar/advertisements.json';
import enAdvertisements from '../../../../messages/en/advertisements.json';
import { AlignmentStage } from './alignment-stage';
import type { AlignmentJobView } from '../types';

const job = (over: Partial<AlignmentJobView> = {}): AlignmentJobView => ({
    status: 'running',
    progress: { done: 1, windows: 2, elapsedMs: 30_000, audioSec: 50.85, failedWindows: 0 },
    failure: null,
    audioAssetId: '6b1ba1786ea2f627bdba814e',
    startedAt: '2026-12-11T07:55:58.052Z',
    finishedAt: null,
    ...over,
});

const renderStage = (value: AlignmentJobView | null, locale: 'ar' | 'en' = 'en') =>
    render(
        <NextIntlClientProvider
            locale={locale}
            messages={{ advertisements: locale === 'ar' ? arAdvertisements : enAdvertisements }}
        >
            <AlignmentStage alignment={value} />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
});

describe('AlignmentStage', () => {
    it('shows the stage with the share of windows done while it is running', () => {
        renderStage(job());

        expect(screen.getByRole('status')).toHaveTextContent(/measuring the words/i);
        expect(screen.getByRole('status')).toHaveTextContent('50% — 1 of 2');
    });

    it('says the words are queued instead of showing a bar that cannot move', () => {
        renderStage(job({ status: 'queued', progress: null }));

        expect(screen.getByRole('status')).toHaveTextContent(/queued for measuring/i);
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('says the measurement started when it is running but no window has finished', () => {
        renderStage(job({ status: 'running', progress: null }));

        expect(screen.getByRole('status')).toHaveTextContent(/measurement has started/i);
        expect(screen.getByRole('status')).not.toHaveTextContent(/queued for measuring/i);
    });

    it('says nothing once the measurement is done', () => {
        const { container } = renderStage(job({ status: 'done', finishedAt: '2026-12-11T07:57:03.852Z' }));

        expect(container).toBeEmptyDOMElement();
    });

    it('says nothing when it failed, because the estimate label covers that case', () => {
        const { container } = renderStage(
            job({ status: 'failed', failure: { code: 'budget', message: 'ran past the budget' } })
        );

        expect(container).toBeEmptyDOMElement();
    });

    it('says nothing when the ad has no measurement', () => {
        const { container } = renderStage(null);

        expect(container).toBeEmptyDOMElement();
    });

    it('reads in Arabic on the Arabic panel', () => {
        renderStage(job({ progress: { done: 1, windows: 2, elapsedMs: 1 } }), 'ar');

        expect(screen.getByRole('status')).toHaveTextContent('قياس الكلمات على الصوت');
        expect(screen.getByRole('status')).toHaveTextContent('1 من 2');
    });
});
