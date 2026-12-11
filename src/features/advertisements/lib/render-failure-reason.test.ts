import { describe, expect, it } from 'vitest';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import arAdvertisements from '../../../../messages/ar/advertisements.json';
import {
    RENDER_FAILURE_CODES,
    renderFailureActionKey,
    renderFailureReasonKey,
} from './render-status';

const pick = (messages: unknown, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => {
        if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
            return (node as Record<string, unknown>)[part];
        }
        return undefined;
    }, messages);

describe('render failure reasons', () => {
    it('names every code the worker can write', () => {
        for (const code of RENDER_FAILURE_CODES) {
            const key = renderFailureReasonKey(code);
            expect(key).toBe(`render.failureReason.${code}`);
            expect(typeof pick(enAdvertisements, key)).toBe('string');
            expect(typeof pick(arAdvertisements, key)).toBe('string');
        }
    });

    it('falls back to a sentence rather than a bare code for an unknown failure', () => {
        expect(renderFailureReasonKey('SOMETHING_NEW')).toBe('render.failureReason.unknown');
        expect(renderFailureReasonKey(undefined)).toBe('render.failureReason.unknown');
        expect(typeof pick(enAdvertisements, 'render.failureReason.unknown')).toBe('string');
        expect(typeof pick(arAdvertisements, 'render.failureReason.unknown')).toBe('string');
    });

    it('says what to do next for the two shapes of failure', () => {
        expect(renderFailureActionKey('COMPOSITION_CHANGED')).toBe('render.failureAction.startAgain');
        expect(renderFailureActionKey('ENCODER_ERROR')).toBe('render.failureAction.retry');
        expect(renderFailureActionKey('SOMETHING_NEW')).toBe('render.failureAction.none');
        for (const action of ['retry', 'startAgain', 'none']) {
            expect(typeof pick(enAdvertisements, `render.failureAction.${action}`)).toBe('string');
            expect(typeof pick(arAdvertisements, `render.failureAction.${action}`)).toBe('string');
        }
    });
});

import { renderStateForPanel } from './render-status';

describe('the state the render panel shows', () => {
    const ad = (mp4Url: string | null, lastRenderedAt: string | null) => ({ mp4Url, lastRenderedAt });

    it('shows a finished render as done even when the job row still says queued', () => {
        expect(
            renderStateForPanel({ status: 'queued', startedAt: '2026-12-11T15:00:00.000Z' }, ad('https://x/y.mp4', '2026-12-11T15:12:00.000Z'))
        ).toBe('completed');
    });

    it('keeps a genuinely live job live when there is no file from it', () => {
        expect(renderStateForPanel({ status: 'rendering', startedAt: '2026-12-11T15:00:00.000Z' }, ad(null, null))).toBe('rendering');
        expect(
            renderStateForPanel({ status: 'queued', startedAt: '2026-12-11T15:00:00.000Z' }, ad('https://x/old.mp4', '2026-12-11T14:00:00.000Z'))
        ).toBe('queued');
    });

    it('never overrides a terminal state, and has nothing to say without a job', () => {
        expect(renderStateForPanel({ status: 'failed', startedAt: '2026-12-11T15:00:00.000Z' }, ad(null, null))).toBe('failed');
        expect(renderStateForPanel(null, ad('https://x/y.mp4', '2026-12-11T15:12:00.000Z'))).toBeNull();
    });
});
