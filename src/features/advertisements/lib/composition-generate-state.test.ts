import { describe, expect, it } from 'vitest';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import arAdvertisements from '../../../../messages/ar/advertisements.json';
import { generateBlockedReasonKey } from './composition-generate-state';

const pick = (messages: unknown, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => {
        if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
            return (node as Record<string, unknown>)[part];
        }
        return undefined;
    }, messages);

const state = (overrides: Partial<Parameters<typeof generateBlockedReasonKey>[0]> = {}) => ({
    canEdit: true,
    hasScript: true,
    generating: false,
    regeneratingImages: false,
    ...overrides,
});

describe('why Generate video cannot be pressed', () => {
    it('says nothing when the button is live', () => {
        expect(generateBlockedReasonKey(state())).toBeNull();
    });

    it('names each reason, and every reason has words in both languages', () => {
        const cases: [Partial<Parameters<typeof generateBlockedReasonKey>[0]>, string][] = [
            [{ canEdit: false }, 'composition.blockedNoPermission'],
            [{ hasScript: false }, 'composition.blockedNoScript'],
            [{ generating: true }, 'composition.blockedGenerating'],
            [{ regeneratingImages: true }, 'composition.blockedRegeneratingImages'],
        ];
        for (const [override, key] of cases) {
            expect(generateBlockedReasonKey(state(override))).toBe(key);
            expect(typeof pick(enAdvertisements, key)).toBe('string');
            expect(typeof pick(arAdvertisements, key)).toBe('string');
        }
    });

    it('prefers the reason that is about the person over the one that is about a running job', () => {
        expect(generateBlockedReasonKey(state({ canEdit: false, generating: true }))).toBe(
            'composition.blockedNoPermission'
        );
    });
});
