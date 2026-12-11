import { describe, expect, it } from 'vitest';

import { ApiError, toApiError } from './api-error';

/**
 * T18 — the one place every caller's `unknown` narrows. The priority chain is
 * the contract: a real ApiError passes through untouched; an Error's own
 * message wins; the backend's {error:{code,message}} envelope wins over the
 * axios boilerplate; the caller's fallbackMessage is last.
 */
describe('toApiError', () => {
    it('passes an existing ApiError through unchanged (no re-wrapping)', () => {
        const original = new ApiError({ code: 'FORBIDDEN', message: 'Nope.', status: 403 });
        expect(toApiError(original, 'fallback')).toBe(original);
    });

    it('wraps a plain Error with UNEXPECTED_ERROR and its message', () => {
        const err = toApiError(new Error('socket blew up'), 'fallback');
        expect(err).toBeInstanceOf(ApiError);
        expect(err.code).toBe('UNEXPECTED_ERROR');
        expect(err.message).toBe('socket blew up');
        expect(err.status).toBe(0);
    });

    it('falls back to the caller message when the Error carries no message', () => {
        expect(toApiError(new Error(''), 'fallback wins').message).toBe('fallback wins');
    });

    it('reads code and message from the axios error envelope', () => {
        const err = toApiError(
            { response: { data: { error: { code: 'QUOTA_EXCEEDED', message: 'Slow down.' } } } },
            'fallback'
        );
        expect(err.code).toBe('QUOTA_EXCEEDED');
        expect(err.message).toBe('Slow down.');
    });

    it('envelope with a code but no message surfaces the code as the message, not the fallback', () => {
        const err = toApiError(
            { response: { data: { error: { code: 'QUOTA_EXCEEDED' } } } },
            'fallback'
        );
        expect(err.code).toBe('QUOTA_EXCEEDED');
        expect(err.message).toBe('QUOTA_EXCEEDED');
    });

    it('falls back for a response without an error envelope', () => {
        const err = toApiError({ response: { data: {} } }, 'fallback wins');
        expect(err.code).toBe('UNEXPECTED_ERROR');
        expect(err.message).toBe('fallback wins');
    });

    it('falls back for arbitrary throwables (strings, objects without response)', () => {
        const a = toApiError('boom', 'fallback wins');
        const b = toApiError({ something: 1 }, 'fallback wins');
        for (const err of [a, b]) {
            expect(err.code).toBe('UNEXPECTED_ERROR');
            expect(err.message).toBe('fallback wins');
        }
    });
});

describe('a request the client gave up on', () => {
    it('never shows the transport text to a person', () => {
        const abort = Object.assign(new Error('signal timed out'), { name: 'AbortError' });
        const error = toApiError(abort, 'The planner took too long to answer. Nothing was lost — try again.');
        expect(error.code).toBe('REQUEST_ABORTED');
        expect(error.message).toBe('The planner took too long to answer. Nothing was lost — try again.');
    });

    it('treats a bare abort message as an abort too', () => {
        const error = toApiError(new Error('The operation was aborted.'), 'Try again.');
        expect(error.code).toBe('REQUEST_ABORTED');
        expect(error.message).toBe('Try again.');
    });

    it('still passes a real server message through', () => {
        const error = toApiError(new Error('CONTENT_PACKAGE_NOT_READY'), 'fallback');
        expect(error.code).toBe('UNEXPECTED_ERROR');
        expect(error.message).toBe('CONTENT_PACKAGE_NOT_READY');
    });
});
