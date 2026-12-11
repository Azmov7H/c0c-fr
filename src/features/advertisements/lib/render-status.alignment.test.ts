import { describe, expect, it } from 'vitest';

import { alignmentPollIntervalMs } from './render-status';

describe('following the measuring stage', () => {
    it('polls while a measurement is queued or running', () => {
        expect(alignmentPollIntervalMs({ status: 'queued' })).toBe(3_000);
        expect(alignmentPollIntervalMs({ status: 'running' })).toBe(3_000);
    });

    it('stops the moment it is done or failed', () => {
        expect(alignmentPollIntervalMs({ status: 'done' })).toBe(false);
        expect(alignmentPollIntervalMs({ status: 'failed' })).toBe(false);
    });

    it('never starts a timer on an ad with no measurement', () => {
        expect(alignmentPollIntervalMs(null)).toBe(false);
        expect(alignmentPollIntervalMs(undefined)).toBe(false);
    });
});
