import { describe, expect, it } from 'vitest';

import { quotaPercent } from './quotas-table';

describe('quotaPercent', () => {
    it('is the rounded share of the limit', () => {
        expect(quotaPercent(1, 3)).toBe(33);
        expect(quotaPercent(40, 100)).toBe(40);
    });

    it('caps at 100 and reads a zero limit as full', () => {
        expect(quotaPercent(5, 3)).toBe(100);
        expect(quotaPercent(0, 0)).toBe(100);
    });

    it('never goes below 0', () => {
        expect(quotaPercent(-2, 10)).toBe(0);
    });
});
