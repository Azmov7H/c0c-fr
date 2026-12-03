// @vitest-environment jsdom
/**
 * WP3 — the Content editor owns versioned, dirty-aware scene editing.
 * The server remains the version authority: the editor never invents a
 * version number or an optimistic-concurrency field the API does not accept.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import { ScriptEditor } from './script-editor';
import { SCENE_TRANSITIONS, SCENE_TRANSITION_LABELS } from '../lib/transition-labels';
import type { Script } from '../types';
import arScripts from '../../../../messages/ar/scripts.json';
import enScripts from '../../../../messages/en/scripts.json';

const mocks = vi.hoisted(() => ({
    script: undefined as Script | undefined,
    update: vi.fn(),
    generate: vi.fn(),
}));

vi.mock('../hooks/use-scripts', () => ({
    useScript: () => ({ data: mocks.script, isLoading: false }),
    useUpdateScript: () => ({ mutate: mocks.update, isPending: false }),
    useGenerateScript: () => ({ mutate: mocks.generate, isPending: false }),
}));

const MESSAGES = { en: enScripts, ar: arScripts } as const;

function renderEditor(ui: ReactElement, locale: keyof typeof MESSAGES = 'en') {
    return render(
        <NextIntlClientProvider locale={locale} messages={{ scripts: MESSAGES[locale] }}>
            {ui}
        </NextIntlClientProvider>
    );
}

const scriptFixture = (overrides: Partial<Script> = {}): Script =>
    ({
        id: 's1',
        projectId: 'p1',
        userId: 'u1',
        version: 2,
        status: 'completed',
        wordCount: 10,
        estimatedTime: '30s',
        readingLevel: 'simple',
        sentiment: 'neutral',
        isDeleted: false,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
        sections: [
            {
                order: 1,
                label: 'Hook',
                content: 'hook text',
                narration: 'hook narration',
                visualDirection: 'face cam',
                transition: 'zoom',
                durationSeconds: 5,
                assetIds: [],
            },
        ],
        ...overrides,
    }) as Script;

beforeEach(() => {
    mocks.script = scriptFixture();
    mocks.update.mockReset();
    mocks.generate.mockReset();
});

afterEach(() => {
    cleanup();
});

describe('WP3 script editor', () => {
    it('shows scene order and an editable duration, with no audio or media controls', () => {
        renderEditor(<ScriptEditor scriptId="s1" />);

        expect(screen.getByText('Order 1')).toBeVisible();
        expect(screen.getByLabelText('Duration (seconds)')).toHaveProperty('value', '5');
        expect(document.querySelector('audio')).toBeNull();
        expect(screen.queryByRole('button', { name: /upload|download|music|sound effect/i })).toBeNull();
    });

    it('estimates the summary from the words, not from the planned scene duration', () => {
        mocks.script = scriptFixture({
            sections: [
                {
                    order: 1,
                    label: 'Hook',
                    content: 'one two three four five six seven eight nine ten eleven twelve',
                    narration: 'hook narration',
                    visualDirection: 'face cam',
                    transition: 'zoom',
                    durationSeconds: 600,
                    assetIds: [],
                },
            ],
        });
        renderEditor(<ScriptEditor scriptId="s1" />);

        // Twelve words speak for about five seconds. The 600s scene duration is the
        // plan, not a measurement, and the summary must not repeat it as one.
        expect(screen.getByText(/12 words · 5s estimated/)).toBeVisible();
    });

    it('marks edits dirty and warns before unloading until the server save succeeds', async () => {
        mocks.update.mockImplementation((_variables, options) => {
            options?.onSuccess?.(scriptFixture({ version: 3 }));
        });
        renderEditor(<ScriptEditor scriptId="s1" />);

        expect(screen.queryByText('Unsaved changes')).toBeNull();
        fireEvent.change(screen.getByLabelText('Section text'), {
            target: { value: 'edited hook text' },
        });
        expect(screen.getByText('Unsaved changes')).toBeVisible();

        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Save script' }));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
        expect(screen.getByText('Script scenes (v3)')).toBeVisible();

        const variables = mocks.update.mock.calls[0]![0];
        expect(variables.data.sections[0].content).toBe('edited hook text');
        expect(variables.data).not.toHaveProperty('version');
        expect(variables.data).not.toHaveProperty('expectedVersion');
    });

    it('exposes only supported transition wire values with isolated English labels', () => {
        expect(SCENE_TRANSITIONS).toEqual(['cut', 'fade', 'dissolve', 'slide', 'zoom', 'none']);
        expect(SCENE_TRANSITION_LABELS).toEqual({
            cut: 'Cut',
            fade: 'Fade',
            dissolve: 'Dissolve',
            slide: 'Slide',
            zoom: 'Zoom',
            none: 'None',
        });

        renderEditor(<ScriptEditor scriptId="s1" />);
        expect(screen.getAllByText('Zoom').length).toBeGreaterThan(0);
        expect(
            screen.getAllByText('zoom').some((wire) => wire.closest('bdi')?.getAttribute('dir') === 'ltr')
        ).toBe(true);
        expect(screen.queryByText(/Zoom In|Zoom Out/)).toBeNull();
    });

    it('keeps Arabic visual direction verbatim in a bidi-auto field', async () => {
        mocks.script = scriptFixture({
            sections: [
                {
                    order: 1,
                    label: 'Hook',
                    content: 'نص المشهد',
                    narration: 'تعليق',
                    visualDirection: 'اتجاه بصري عربي — لا يُعاد كتابته',
                    transition: 'cut',
                    durationSeconds: 4,
                    assetIds: [],
                },
            ],
        });
        mocks.update.mockImplementation((_variables, options) => {
            options?.onSuccess?.(scriptFixture({ version: 3 }));
        });

        renderEditor(<ScriptEditor scriptId="s1" />, 'ar');

        const visual = screen.getByLabelText('التوجيه البصري');
        expect(visual.getAttribute('dir')).toBe('auto');
        expect(visual).toHaveProperty('value', 'اتجاه بصري عربي — لا يُعاد كتابته');

        fireEvent.change(screen.getByLabelText('نص المقطع'), {
            target: { value: 'نص معدّل' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'حفظ النص' }));
        await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1));
        expect(mocks.update.mock.calls[0]![0].data.sections[0].visualDirection).toBe(
            'اتجاه بصري عربي — لا يُعاد كتابته'
        );
    });
});
