// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enTrends from '../../../../messages/en/trends.json';
import { TrendsContent } from './trends-content';
import type { TrendFeed } from '../types';

const mocks = vi.hoisted(() => ({
    feed: {
        data: undefined as TrendFeed | undefined,
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    },
}));

vi.mock('../hooks/use-trends', () => ({
    useGlobalTrendFeed: () => mocks.feed,
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    usePathname: () => '/en/trends',
}));

function renderUi() {
    return render(
        <NextIntlClientProvider locale="en" messages={{ trends: enTrends }}>
            <TrendsContent />
        </NextIntlClientProvider>
    );
}

const measuredFeed = (overrides: object = {}): TrendFeed =>
    ({
        scope: 'global',
        windowDays: 7,
        computedAt: '2026-11-08T10:00:00.000Z',
        fetchedAt: '2026-11-08T10:00:00.000Z',
        freshness: 'fresh',
        provider: 'internal-db',
        providerStatus: 'ok',
        source: 'measured',
        topics: [
            {
                topic: 'AI & ML',
                rank: 1,
                viralScore: 100,
                components: { demand: 100, supply: 100, engagement: 100, velocity: 100 },
                measuredComponents: ['demand'],
                projectCount: 3,
                keywordCount: 2,
                avgEngagement: 80,
                growthPct: 200,
                previousCount: 3,
                growthBasis: 'measured',
                platforms: ['youtube'],
                relatedTopics: [],
                creatorCount: 2,
                source: 'measured',
                category: 'tech',
            },
        ],
        ...overrides,
    }) as TrendFeed;

describe('TrendsContent (P03)', () => {
    it('renders the measured feed with provenance, never projected reports as live', () => {
        mocks.feed.data = measuredFeed();
        mocks.feed.isLoading = false;
        mocks.feed.isError = false;
        renderUi();
        expect(screen.getByText('Ideas & Trends')).toBeTruthy();
        expect(screen.getByText('AI & ML')).toBeTruthy();
        expect(screen.getByText(/measured demand/)).toBeTruthy();
        expect(screen.getByText(/Measured · platform activity/)).toBeTruthy();
        expect(screen.queryByText(/internal-db/)).toBeNull();
        expect(screen.queryByText(/2026-11-08T10:00:00/)).toBeNull();
        expect(screen.getByText(/measured Nov 8, 2026/)).toBeTruthy();
        expect(screen.queryByText('AI Video Generation')).toBeNull();
        expect(screen.queryByText(/24h/)).toBeNull();
    });

    it('names the YouTube provider in plain language when the chain serves it', () => {
        mocks.feed.data = measuredFeed({ provider: 'youtube-trending' });
        renderUi();
        expect(screen.getByText(/Measured · YouTube/)).toBeTruthy();
        expect(screen.queryByText(/youtube-trending/)).toBeNull();
    });

    it('shows a stale snapshot banner, not a live claim', () => {
        mocks.feed.data = measuredFeed({ freshness: 'stale', providerStatus: 'stale' });
        renderUi();
        expect(screen.getAllByText(/Stale snapshot/).length).toBeGreaterThan(0);
    });

    it('provider unavailable is a visible empty state, never invented topics', () => {
        mocks.feed.data = measuredFeed({ topics: [], providerStatus: 'unavailable', computedAt: null, fetchedAt: null });
        renderUi();
        expect(screen.getByText('Provider unavailable')).toBeTruthy();
        expect(screen.queryByText('AI & ML')).toBeNull();
    });

    it('empty window shows a reason, not a blank page', () => {
        mocks.feed.data = measuredFeed({ topics: [] });
        renderUi();
        expect(screen.getByText('No trends for this window')).toBeTruthy();
    });

    const withBasis = (growthBasis: string | undefined, growthPct = 500) => {
        const feed = measuredFeed();
        const topic = { ...feed.topics[0], growthPct } as Record<string, unknown>;
        if (growthBasis) topic.growthBasis = growthBasis;
        else delete topic.growthBasis;
        mocks.feed.data = { ...feed, topics: [topic] } as unknown as TrendFeed;
        mocks.feed.isLoading = false;
        mocks.feed.isError = false;
        renderUi();
    };

    it('shows the percentage only when growth is a measurement', () => {
        withBasis('measured', 200);
        expect(screen.getByText('+200%')).toBeTruthy();
    });

    it('shows "New" instead of the capped +500% for a topic with no earlier projects', () => {
        withBasis('new');
        expect(screen.queryByText(/500%/)).toBeNull();
        expect(screen.getByText('New')).toBeTruthy();
    });

    it('shows "Early data" on a thin base', () => {
        withBasis('low-base', 100);
        expect(screen.queryByText(/100%/)).toBeNull();
        expect(screen.getByText('Early data')).toBeTruthy();
    });

    it('shows no figure on an older snapshot without a basis', () => {
        withBasis(undefined, 500);
        expect(screen.queryByText(/500%/)).toBeNull();
    });
});
