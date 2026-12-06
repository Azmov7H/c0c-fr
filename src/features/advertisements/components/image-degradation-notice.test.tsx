// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { ImageDegradationNotice } from './image-degradation-notice';

const renderNotice = (degradation: Parameters<typeof ImageDegradationNotice>[0]['degradation']) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <ImageDegradationNotice degradation={degradation} />
        </NextIntlClientProvider>
    );

afterEach(() => {
    cleanup();
});

describe('ImageDegradationNotice', () => {
    it('renders nothing for a clean photo set', () => {
        const { container } = renderNotice(null);

        expect(container).toBeEmptyDOMElement();
    });

    it('lists every reason the set was flagged for', () => {
        renderNotice({
            reasons: ['repeated-photo', 'topic-fallback', 'weak-scene'],
            repeatedPhoto: true,
            topicFallbackScenes: [1, 3],
            weakScenes: [4],
        });

        expect(screen.getByRole('status')).toBeVisible();
        expect(screen.getByText(enAdvertisements.composition.degradedRepeated)).toBeVisible();
        expect(
            screen.getByText('2 scene(s) fell back to your project topic instead of a scene-specific search.')
        ).toBeVisible();
        expect(screen.getByText('1 scene(s) have no photo that matched the scene.')).toBeVisible();
    });

    it('lists only the reasons that apply', () => {
        renderNotice({
            reasons: ['weak-scene'],
            repeatedPhoto: false,
            topicFallbackScenes: [],
            weakScenes: [2, 5],
        });

        expect(screen.queryByText(enAdvertisements.composition.degradedRepeated)).toBeNull();
        expect(screen.getByText('2 scene(s) have no photo that matched the scene.')).toBeVisible();
    });
});
