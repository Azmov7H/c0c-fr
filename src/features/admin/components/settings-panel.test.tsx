// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdmin from '../../../../messages/en/admin.json';

vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

import { SettingsPanel } from './settings-panel';
import { EMPTY_SETTINGS, type AdminSettings } from '../services/settings.admin.service';

const settings: AdminSettings = {
    settings: { 'support.banner': '', 'ai.retentionDays': 90 },
    config: {
        environment: 'production',
        aiConfigured: true,
        stripeConfigured: true,
        cloudinaryConfigured: false,
        sentryConfigured: false,
    },
    updatedAt: '2026-12-05T09:00:00.000Z',
};

const renderPanel = (input: AdminSettings = settings) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ admin: enAdmin }}>
            <SettingsPanel settings={input} />
        </NextIntlClientProvider>
    );

describe('SettingsPanel', () => {
    it('shows the environment the settings apply to', () => {
        renderPanel();

        expect(screen.getByText(/production/)).toBeInTheDocument();
    });

    it('shows a setting value and names an empty one instead of leaving it blank', () => {
        renderPanel();

        expect(screen.getByText('90')).toBeInTheDocument();
        expect(screen.getByText('Not set')).toBeInTheDocument();
    });

    it('shows when the settings last changed', () => {
        renderPanel();

        expect(screen.getByText(/Last changed/)).toBeInTheDocument();
    });

    it('says so when nothing is stored', () => {
        renderPanel(EMPTY_SETTINGS);

        expect(screen.getByText('No settings stored')).toBeInTheDocument();
    });
});
