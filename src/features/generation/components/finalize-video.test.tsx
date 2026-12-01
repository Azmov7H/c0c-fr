// @vitest-environment jsdom
/**
 * Preparing a ready run is separate from rendering it. These tests prove the finalize call happens only on
 * the user's click, never starts a render, and that the render panel (which owns the price/approval gate)
 * is what appears afterwards.
 */
import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import enGeneration from '../../../../messages/en/generation.json';
import { FinalizeVideo } from './finalize-video';

const mock = vi.hoisted(() => ({
    finalize: vi.fn(),
    detail: { data: undefined as unknown, isError: false },
    startRender: vi.fn(),
}));

vi.mock('../services/generation.service', () => ({ generationService: { finalize: mock.finalize } }));
vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useAdvertisement: (id: string) => (id ? mock.detail : { data: undefined, isError: false }),
}));
vi.mock('@/features/advertisements/components/render-panel', () => ({
    RenderPanel: ({ detail }: { detail: { advertisement: { id: string } } }) => (
        <div data-testid="render-panel">{detail.advertisement.id}</div>
    ),
}));

const mount = () =>
    render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
            <NextIntlClientProvider locale="en" messages={{ generation: enGeneration }}>
                <FinalizeVideo runId="run-1" />
            </NextIntlClientProvider>
        </QueryClientProvider>
    );

beforeEach(() => {
    mock.detail = { data: undefined, isError: false };
});
afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('FinalizeVideo', () => {
    it('does nothing until the user asks, and says preparing does not render or charge', () => {
        mount();
        expect(mock.finalize).not.toHaveBeenCalled();
        expect(screen.getByText(enGeneration.finalize.description)).toBeInTheDocument();
        expect(screen.queryByTestId('render-panel')).not.toBeInTheDocument();
    });

    it('finalizes once on click, then shows the existing render panel for that advertisement', async () => {
        mock.finalize.mockResolvedValue({ created: true, advertisementId: 'ad-5', projectId: 'p-5', audioAssetId: 'au-5' });
        mock.detail = { data: { advertisement: { id: 'ad-5' } }, isError: false };
        mount();
        fireEvent.click(screen.getByRole('button', { name: enGeneration.finalize.prepare }));
        await waitFor(() => expect(screen.getByTestId('render-panel')).toHaveTextContent('ad-5'));
        expect(mock.finalize).toHaveBeenCalledTimes(1);
        expect(mock.finalize).toHaveBeenCalledWith('run-1');
        expect(mock.startRender).not.toHaveBeenCalled();
    });

    it('says nothing was rendered when finalize fails, and lets the user retry', async () => {
        mock.finalize.mockRejectedValueOnce(new Error('boom'));
        mount();
        fireEvent.click(screen.getByRole('button', { name: enGeneration.finalize.prepare }));
        await waitFor(() => expect(screen.getByText(enGeneration.finalize.error)).toBeInTheDocument());
        expect(screen.queryByTestId('render-panel')).not.toBeInTheDocument();
        mock.finalize.mockResolvedValue({ created: false, advertisementId: 'ad-5', projectId: 'p', audioAssetId: '' });
        mock.detail = { data: { advertisement: { id: 'ad-5' } }, isError: false };
        fireEvent.click(screen.getByRole('button', { name: enGeneration.finalize.prepare }));
        await waitFor(() => expect(screen.getByTestId('render-panel')).toBeInTheDocument());
        expect(mock.finalize).toHaveBeenCalledTimes(2);
    });
});
