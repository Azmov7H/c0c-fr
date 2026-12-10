// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const mocks = vi.hoisted(() => ({ setTypeface: vi.fn() }));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useSetTypeface: () => ({ isPending: false, mutate: mocks.setTypeface }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('./render-cost-gate', () => ({
    RenderCostGate: ({ label }: { label: string }) => <button>{label}</button>,
}));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const renderPanel = (detail = detailFixture({ renderJobs: [] })) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detail} canEdit />
        </NextIntlClientProvider>
    );

const picker = () => screen.getByLabelText('Typeface') as HTMLSelectElement;

afterEach(cleanup);

describe('the four choices the form promised', () => {
    it('shows the animation style the ad holds, since this panel cannot change it', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.videoStyle = 'animation';
        renderPanel(detail);
        expect(screen.getByLabelText('Animation style').textContent).toBe('Animated scenes');
    });
});

describe('the typeface picker', () => {
    it('shows the current look as the default, named as the look it is', () => {
        renderPanel();
        expect(picker().value).toBe('default');
        expect(screen.getByRole('option', { name: /current look \(noto sans arabic\)/i })).toBeTruthy();
        expect(screen.getByRole('option', { name: /tajawal black/i })).toBeTruthy();
    });

    it('starts from the face saved on the ad', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.typeface = 'tajawal';
        renderPanel(detail);
        expect(picker().value).toBe('tajawal');
    });

    it('saves the choice on the ad, so the next render draws it', () => {
        renderPanel();
        fireEvent.change(picker(), { target: { value: 'tajawal' } });
        expect(mocks.setTypeface).toHaveBeenCalledWith('tajawal');
    });
});
