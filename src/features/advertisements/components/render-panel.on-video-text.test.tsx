// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const mocks = vi.hoisted(() => ({ start: vi.fn() }));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: mocks.start }),
    useSetTypeface: () => ({ isPending: false, mutate: vi.fn() }),
    useSetVideoStyle: () => ({ isPending: false, mutate: vi.fn() }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('./render-cost-gate', () => ({
    RenderCostGate: ({ label, disabled, onConfirm }: { label: string; disabled?: boolean; onConfirm: () => void }) => (
        <button disabled={disabled} onClick={onConfirm}>{label}</button>
    ),
}));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const renderPanel = (detail = detailFixture({ renderJobs: [] })) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detail} canEdit />
        </NextIntlClientProvider>
    );

const box = () => screen.getByRole('checkbox', { name: /words over the picture/i }) as HTMLInputElement;

afterEach(cleanup);

describe('on-video text toggle', () => {
    it('starts off, because the caption band is the text layer', () => {
        renderPanel();
        expect(box().checked).toBe(false);
    });

    it('starts from the choice saved on the ad', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.onVideoText = true;
        renderPanel(detail);
        expect(box().checked).toBe(true);
    });

    it('names the choice on the render, so the server records it', () => {
        renderPanel();
        fireEvent.click(box());
        fireEvent.click(screen.getByRole('button', { name: /start render/i }));
        expect(mocks.start).toHaveBeenCalledWith({ resolution: expect.any(String), captions: true, onVideoText: true });
    });

    it('leaves it off when the box is untouched', () => {
        renderPanel();
        fireEvent.click(screen.getByRole('button', { name: /start render/i }));
        expect(mocks.start).toHaveBeenCalledWith({ resolution: expect.any(String), captions: true, onVideoText: false });
    });
});
