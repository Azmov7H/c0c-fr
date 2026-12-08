// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { getQueryClient } from './query-client';

/**
 * The other half of T18's boundary rule, which the node suite cannot reach: on
 * the server every call is a fresh client, but in the browser the page keeps
 * exactly ONE. Two clients would mean two caches, and a logout that clears one
 * of them leaves the other holding the previous user's data (T10 AC6).
 *
 * jsdom environment on purpose, with the same docblock the other DOM-dependent
 * lib suite uses (`realtime-availability.test.ts`): the branch under test is
 * `typeof window === 'undefined'`, so it needs a window to exist.
 */
describe('query-client in the browser', () => {
    it('keeps ONE client for the page', () => {
        expect(typeof window).toBe('object');

        const first = getQueryClient();
        const second = getQueryClient();

        expect(second).toBe(first);
    });
});
