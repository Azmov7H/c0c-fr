// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const mocks = vi.hoisted(() => ({ error: { current: null as Error | null } }));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: mocks.error.current, mutate: vi.fn() }),
    useSetTypeface: () => ({ isPending: false, mutate: vi.fn() }),
    useSetVideoStyle: () => ({ isPending: false, mutate: vi.fn() }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('./render-cost-gate', () => ({
    RenderCostGate: ({ label }: { label: string }) => <button>{label}</button>,
}));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

afterEach(cleanup);

describe('a render the server refused', () => {
    it('shows what the server said, not a generic line', () => {
        mocks.error.current = new Error(
            'This ad uses a voice-over you uploaded, and its words have not been timed yet.'
        );
        render(
            <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
                <RenderPanel detail={detailFixture({ renderJobs: [] })} canEdit />
            </NextIntlClientProvider>
        );
        expect(screen.getByText(/voice-over you uploaded/i)).toBeTruthy();
    });
});
