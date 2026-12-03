import { describe, expect, it } from 'vitest';

import { quotaReturned } from './renders-table';

describe('quotaReturned', () => {
    it('is true for a failed or cancelled job that no longer holds the unit', () => {
        expect(quotaReturned({ status: 'failed', quotaReserved: false })).toBe(true);
        expect(quotaReturned({ status: 'cancelled', quotaReserved: false })).toBe(true);
    });

    it('is false while the unit is still held or the job is not terminal', () => {
        expect(quotaReturned({ status: 'failed', quotaReserved: true })).toBe(false);
        expect(quotaReturned({ status: 'completed', quotaReserved: false })).toBe(false);
        expect(quotaReturned({ status: 'rendering', quotaReserved: false })).toBe(false);
    });
});
