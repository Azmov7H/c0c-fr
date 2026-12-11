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

const renderPanel = () =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <RenderPanel detail={detailFixture({ renderJobs: [] })} canEdit />
        </NextIntlClientProvider>
    );

afterEach(cleanup);

describe('captions toggle', () => {
    it('starts the render with captions on by default', () => {
        renderPanel();
        fireEvent.click(screen.getByRole('checkbox', { name: /captions/i }));
        fireEvent.click(screen.getByRole('checkbox', { name: /captions/i }));
        fireEvent.click(screen.getByRole('button', { name: /start render/i }));
        expect(mocks.start).toHaveBeenCalledWith({ resolution: expect.any(String), captions: true, onVideoText: false });
    });

    it('starts from the captions value saved with the run', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.captions = false;
        render(
            <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
                <RenderPanel detail={detail} canEdit />
            </NextIntlClientProvider>
        );
        expect((screen.getByRole('checkbox', { name: /captions/i }) as HTMLInputElement).checked).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: /start render/i }));
        expect(mocks.start).toHaveBeenCalledWith({ resolution: expect.any(String), captions: false, onVideoText: false });
    });

    it('starts the render with captions off when the box is unchecked', () => {
        renderPanel();
        fireEvent.click(screen.getByRole('checkbox', { name: /captions/i }));
        fireEvent.click(screen.getByRole('button', { name: /start render/i }));
        expect(mocks.start).toHaveBeenCalledWith({ resolution: expect.any(String), captions: false, onVideoText: false });
    });
});
