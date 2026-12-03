import { describe, expect, it } from 'vitest';

import { isCancellableRender, isValidAdjustUnits } from './admin-actions.service';

describe('isCancellableRender', () => {
    it('allows active jobs only', () => {
        for (const status of ['queued', 'rendering', 'processing-audio', 'finalizing']) {
            expect(isCancellableRender(status)).toBe(true);
        }
        for (const status of ['completed', 'failed', 'cancelled']) {
            expect(isCancellableRender(status)).toBe(false);
        }
    });
});

describe('isValidAdjustUnits', () => {
    it('accepts whole numbers in range except 0', () => {
        expect(isValidAdjustUnits(1)).toBe(true);
        expect(isValidAdjustUnits(-1000)).toBe(true);
    });

    it('rejects 0, fractions and out-of-range values', () => {
        expect(isValidAdjustUnits(0)).toBe(false);
        expect(isValidAdjustUnits(1.5)).toBe(false);
        expect(isValidAdjustUnits(1001)).toBe(false);
        expect(isValidAdjustUnits(Number.NaN)).toBe(false);
    });
});
