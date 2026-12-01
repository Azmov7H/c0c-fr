// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enSettings from '../../../../messages/en/settings.json';
import arSettings from '../../../../messages/ar/settings.json';
import { VideoStyleCard } from './video-style-card';

const mocks = vi.hoisted(() => ({
    data: { stylePreset: null as string | null, presets: ['clean-light', 'neon-pop', 'night-green', 'zero-dev'] },
    mutate: vi.fn(),
    isLoading: false,
    isError: false,
}));

vi.mock('../hooks/use-settings', () => ({
    useVideoStyle: () => ({ data: mocks.isError ? undefined : mocks.data, isLoading: mocks.isLoading, isError: mocks.isError }),
    useSetVideoStyle: () => ({ mutate: mocks.mutate, isPending: false }),
}));

const CATALOGS = { en: enSettings, ar: arSettings };

const view = (locale: 'en' | 'ar' = 'en') =>
    render(
        <NextIntlClientProvider locale={locale} messages={{ settings: CATALOGS[locale] }}>
            <VideoStyleCard />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
    mocks.mutate.mockReset();
    mocks.data = { stylePreset: null, presets: ['clean-light', 'neon-pop', 'night-green', 'zero-dev'] };
    mocks.isLoading = false;
    mocks.isError = false;
});

describe('VideoStyleCard', () => {
    it('lists the default look plus every preset the server offers, with the current choice checked', () => {
        mocks.data.stylePreset = 'neon-pop';
        view();
        const radios = screen.getAllByRole('radio');
        expect(radios).toHaveLength(5);
        expect(screen.getByRole('radio', { name: /Neon pop/ }).getAttribute('aria-checked')).toBe('true');
        expect(screen.getByRole('radio', { name: /Default look/ }).getAttribute('aria-checked')).toBe('false');
    });

    it('saves the chosen preset, and null for the default look', () => {
        mocks.data.stylePreset = 'neon-pop';
        view();
        fireEvent.click(screen.getByRole('radio', { name: /Zero Dev/ }));
        expect(mocks.mutate).toHaveBeenCalledWith('zero-dev');
        fireEvent.click(screen.getByRole('radio', { name: /Default look/ }));
        expect(mocks.mutate).toHaveBeenCalledWith(null);
    });

    it('does not save when the current choice is clicked again', () => {
        mocks.data.stylePreset = 'zero-dev';
        view();
        fireEvent.click(screen.getByRole('radio', { name: /Zero Dev/ }));
        expect(mocks.mutate).not.toHaveBeenCalled();
    });

    it('shows a load error instead of options', () => {
        mocks.isError = true;
        view();
        expect(screen.getByText('Could not load your video style.')).toBeTruthy();
        expect(screen.queryAllByRole('radio')).toHaveLength(0);
    });

    it('renders in Arabic with no English fallback', () => {
        view('ar');
        expect(screen.getByText('أسلوب الفيديو')).toBeTruthy();
        expect(screen.getByRole('radio', { name: /زيرو ديف/ })).toBeTruthy();
    });
});
