// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import { CompositionPanel } from './composition-panel';

vi.mock('../hooks/use-advertisements', () => ({
    useGenerateVideo: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useRegenerateImages: () => ({ isPending: false, error: null, mutate: vi.fn() }),
    useRegenerateScene: () => ({ isPending: false, error: null, variables: null, mutate: vi.fn() }),
    useEditScene: () => ({ isPending: false, error: null, variables: null, mutate: vi.fn() }),
    useComposition: () => ({ data: undefined, error: undefined, refetch: vi.fn() }),
    useVideoPreview: () => ({ data: undefined, error: undefined, refetch: vi.fn() }),
}));
vi.mock('./gate-error', () => ({ GateError: () => null }));
vi.mock('@/i18n/locale', () => ({ useUrlLocale: () => 'en' }));

const base = detailFixture();
const scene = {
    sceneId: 'scene-1',
    sourceSectionId: 'scene-1',
    intent: 'Morning juice stand in Cairo',
    durationSec: 5,
    language: 'ar',
    direction: 'rtl',
    layers: [{ id: 'layer-image', type: 'image', assetRef: 'img-1', z: 0 }],
    transitionIn: { type: 'fade', durationSec: 0.3 },
    transitionOut: { type: 'fade', durationSec: 0.3 },
};
const detail = {
    ...base,
    images: [{ id: 'img-1', url: 'https://images.unsplash.com/a.jpg', alt: 'juice stand', query: 'juice stand cairo', score: 2 }],
    composition: { ...(base.composition as unknown as Record<string, unknown>), scenes: [scene] },
} as typeof base;

const renderPanel = (input: typeof detail) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <CompositionPanel detail={input} canEdit />
        </NextIntlClientProvider>
    );

afterEach(cleanup);

describe('scene image record', () => {
    it('shows the query and score behind the photo a scene uses', () => {
        renderPanel(detail);
        expect(screen.getByText(/juice stand cairo/)).toBeVisible();
        expect(screen.getByText(/relevance 2/)).toBeVisible();
    });

    it('says nothing when the record has no query, as on ads made before it was kept', () => {
        renderPanel({
            ...detail,
            images: [{ id: 'img-1', url: 'https://images.unsplash.com/a.jpg', alt: 'juice stand' }],
        });
        expect(screen.queryByText(/relevance/)).toBeNull();
    });

    it('offers a way to regenerate the images without touching the script', () => {
        renderPanel(detail);
        expect(screen.getByRole('button', { name: /Regenerate images/ })).toBeVisible();
    });
});
