// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { NextIntlClientProvider } from 'next-intl';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { RenderPanel } from './render-panel';

const mocks = vi.hoisted(() => ({ setTypeface: vi.fn(), setVideoStyle: vi.fn() }));

vi.mock('../hooks/use-advertisements', () => ({
    useRenderJobs: () => ({ data: [], error: null, refetch: vi.fn() }),
    useRenderJob: () => ({ data: undefined }),
    useStartRender: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useSetTypeface: () => ({ isPending: false, mutate: mocks.setTypeface }),
    useSetVideoStyle: () => ({ isPending: false, mutate: mocks.setVideoStyle }),
    useCancelRender: () => ({ isPending: false, mutate: vi.fn() }),
    useRetryRender: () => ({ isPending: false, mutate: vi.fn() }),
    useDownloadRender: () => ({ isPending: false, mutate: vi.fn() }),
}));
vi.mock('./render-cost-gate', () => ({
    // The real gate carries the panel's disabled state, so the mock has to as well or a test cannot
    // tell a blocked render from an offered one.
    RenderCostGate: ({ label, disabled }: { label: string; disabled?: boolean }) => (
        <button disabled={disabled}>{label}</button>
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

const picker = () => screen.getByLabelText('Typeface') as HTMLSelectElement;

afterEach(cleanup);

describe('the four choices the form promised', () => {
    it('offers all three styles, with the one the ad holds chosen', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.videoStyle = 'animation';
        renderPanel(detail);
        const choices = screen.getAllByRole('button').filter((node) => node.getAttribute('aria-pressed') !== null);
        expect(choices.map((node) => node.textContent)).toEqual([
            'Slides of photographs',
            'Animated scenes',
            'Photographs and drawn scenes',
        ]);
        expect(choices[1].getAttribute('aria-pressed')).toBe('true');
        expect(choices[0].getAttribute('aria-pressed')).toBe('false');
    });

    it('saves the style on the ad, so the next render draws it', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.videoStyle = 'images';
        renderPanel(detail);
        fireEvent.click(screen.getByRole('button', { name: 'Photographs and drawn scenes' }));
        expect(mocks.setVideoStyle).toHaveBeenCalledWith('hybrid');
    });
});

describe('the typeface picker', () => {
    it('shows the current look as the default, named as the look it is', () => {
        renderPanel();
        expect(picker().value).toBe('default');
        // The default option names the face it draws, not a word like "default": the copy changed to
        // the face's own name and this expectation had been failing on a clean tree since, which is
        // how a folder full of red stops being read.
        expect(screen.getByRole('option', { name: /noto sans arabic/i })).toBeTruthy();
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

describe('a generation run still writing the composition', () => {
    it('does not offer a render that the queue would refuse', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.videoStyle = 'animation';
        detail.advertisement.generating = true;
        renderPanel(detail);
        // The notice says why, and the button is not offered at all while the run is writing: a
        // queued job came back as COMPOSITION_CHANGED a moment later, which reads as a broken button.
        expect(screen.getByText(/A generation is still writing this video/i)).toBeTruthy();
        expect((screen.getByRole('button', { name: 'Start render' }) as HTMLButtonElement).disabled).toBe(true);
    });

    it('offers the render once the run has finished', () => {
        const detail = detailFixture({ renderJobs: [] });
        detail.advertisement.generating = false;
        renderPanel(detail);
        expect(screen.queryByText(/A generation is still writing this video/i)).toBeNull();
        expect((screen.getByRole('button', { name: 'Start render' }) as HTMLButtonElement).disabled).toBe(false);
    });
});
