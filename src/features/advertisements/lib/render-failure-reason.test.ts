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
