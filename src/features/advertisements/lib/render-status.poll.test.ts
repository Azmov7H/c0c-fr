// A panel that goes quiet after one failed fetch told him his render had not started while the
// file was already uploaded. Polling survives the error instead of stopping.
import { describe, expect, it } from 'vitest';

import { pollIntervalAfterError, renderJobListPollInterval, renderPollIntervalMs } from './render-status';

describe('poll intervals after a failed refetch', () => {
    it('keeps polling on a slower beat when the last fetch errored', () => {
        expect(pollIntervalAfterError('error', renderPollIntervalMs('rendering'))).toBe(5_000);
        expect(pollIntervalAfterError('error', false)).toBe(5_000);
    });

    it('leaves the normal cadence alone once a fetch lands', () => {
        expect(pollIntervalAfterError('success', renderPollIntervalMs('rendering'))).toBe(2_000);
        expect(pollIntervalAfterError('success', false)).toBe(false);
    });

    it('still follows a queued job over HTTP', () => {
        const job = { status: 'queued' } as Parameters<typeof renderJobListPollInterval>[0][number];
        expect(renderJobListPollInterval([job])).toBe(2_000);
    });
});
