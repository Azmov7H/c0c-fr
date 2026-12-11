import { beforeEach, describe, expect, it, vi } from 'vitest';

import { config } from '@/config';

import { advertisementsService } from './advertisements.service';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
}));

vi.mock('@/services/api-client', () => ({
    default: {
        get: mocks.get,
        post: mocks.post,
        patch: mocks.patch,
        delete: mocks.delete,
    },
}));

type Call = [string, unknown?, { headers?: Record<string, string> }?];

const envelope = <T>(data?: T) => ({
    success: true,
    ...(data === undefined ? {} : { data }),
});
const apiResponse = <T>(data?: T) => ({ data: envelope(data) });

beforeEach(() => {
    vi.clearAllMocks();
});

describe('advertisementsService', () => {
    it('saves the narration markers on the audio asset', async () => {
        mocks.patch.mockResolvedValue(apiResponse(undefined));

        await advertisementsService.saveNarrationSpans('audio-1', [
            { start: 0, end: 1.2 },
            { start: 1.4, end: 3 },
        ]);

        expect(mocks.patch).toHaveBeenCalledWith('/audio/audio-1', {
            speechSpans: [
                { start: 0, end: 1.2 },
                { start: 1.4, end: 3 },
            ],
        });
    });


    it('lists advertisements through the rewritten API path and unwraps the envelope', async () => {
        const list = { items: [], total: 0 };
        mocks.get.mockResolvedValue(apiResponse(list));

        await expect(
            advertisementsService.list({ page: 2, limit: 12, status: '', search: '  projeto  ' })
        ).resolves.toEqual(list);

        expect(mocks.get).toHaveBeenCalledWith('/advertisements', {
            params: { page: 2, limit: 12, status: undefined, search: 'projeto' },
        });
    });

    it('sends a fresh idempotency key and a bounded duration when generating', async () => {
        const generated = { detail: {}, generatedBy: 'fallback' };
        mocks.post.mockResolvedValue(apiResponse(generated));

        await expect(advertisementsService.generate('ad-1', 30)).resolves.toEqual(generated);

        const [path, body, options] = mocks.post.mock.calls[0] as Call;
        expect(path).toBe('/advertisements/ad-1/video/generate');
        expect(body).toEqual({ targetDurationSec: 30 });
        expect(options?.headers?.['Idempotency-Key']).toMatch(/^ads-generate-/);
    });

    it('patches a scene edit with the encoded scene id and the patch body', async () => {
        const detail = { advertisement: { id: 'ad-1' } };
        mocks.patch.mockResolvedValue(apiResponse(detail));

        await expect(
            advertisementsService.editScene('ad-1', 'scene 1/خ', { headline: 'عنوان جديد' })
        ).resolves.toEqual(detail);
        const [url, body] = mocks.patch.mock.calls[0] as Call;
        expect(url).toBe(`/advertisements/ad-1/video/scenes/${encodeURIComponent('scene 1/خ')}`);
        expect(body).toEqual({ headline: 'عنوان جديد' });
    });

    it('keeps voice selection explicit and omits audioId when it is not needed', async () => {
        mocks.patch.mockResolvedValue(apiResponse({}));

        await advertisementsService.setVoice('ad-1', 'existing', 'audio-9');
        expect(mocks.patch).toHaveBeenLastCalledWith('/advertisements/ad-1/voice', {
            source: 'existing',
            audioId: 'audio-9',
        });

        await advertisementsService.setVoice('ad-1', 'none');
        expect(mocks.patch).toHaveBeenLastCalledWith('/advertisements/ad-1/voice', {
            source: 'none',
        });
    });

    it('sends only capability-verified generation fields', async () => {
        mocks.post.mockResolvedValue(apiResponse({}));

        await advertisementsService.generateVoice('ad-1', {
            locale: 'ar-XA',
            dialect: 'msa',
            voiceId: 'Magpie-Multilingual.AR-XA.Sofia',
        });

        const [path, body, options] = mocks.post.mock.calls.at(-1) as Call;
        expect(path).toBe('/advertisements/ad-1/voice/generate');
        expect(body).toEqual({
            locale: 'ar-XA',
            dialect: 'msa',
            voiceId: 'Magpie-Multilingual.AR-XA.Sofia',
        });
        expect(JSON.stringify(body)).not.toMatch(/gender|style/i);
        expect(options?.headers?.['Idempotency-Key']).toMatch(/^ads-voice-/);
    });

    it('sends captions: false only when captions are switched off', async () => {
        mocks.post.mockResolvedValue(apiResponse({ job: {}, reused: false }));

        await advertisementsService.startRender('ad-1', '720p');
        await advertisementsService.startRender('ad-1', '720p', false);

        expect((mocks.post.mock.calls[0] as Call)[1]).toEqual({
            resolution: '720p',
            aspectRatio: '16:9',
            onVideoText: false,
        });
        expect((mocks.post.mock.calls[1] as Call)[1]).toEqual({
            resolution: '720p',
            aspectRatio: '16:9',
            captions: false,
            onVideoText: false,
        });
    });

    it('names the on-video text on every render, so the ad records the choice', async () => {
        mocks.post.mockResolvedValue(apiResponse({ job: {}, reused: false }));

        await advertisementsService.startRender('ad-1', '720p', true, true);

        // Off is named too: the server keeps what the ad already says when the field is absent, so a
        // payload that left it out could never turn the words back off.
        expect((mocks.post.mock.calls[0] as Call)[1]).toEqual({
            resolution: '720p',
            aspectRatio: '16:9',
            onVideoText: true,
        });
    });

    it('stamps retries with their own idempotency key', async () => {
        mocks.post.mockResolvedValue(apiResponse({ job: {}, reused: false }));

        await advertisementsService.retryRender('ad-1', 'job-1');

        const [path, body, options] = mocks.post.mock.calls[0] as Call;
        expect(path).toBe('/advertisements/ad-1/render-jobs/job-1/retry');
        expect(body).toEqual({});
        expect(options?.headers?.['Idempotency-Key']).toMatch(/^ads-retry-/);
    });

    it('downloads authenticated MP4 bytes and prefers the RFC 5987 filename', async () => {
        const bytes = new Blob(['mp4']);
        mocks.get.mockResolvedValue({
            data: bytes,
            headers: {
                get: (name: string) =>
                    name === 'content-disposition'
                        ? `attachment; filename="advertisement.mp4"; filename*=UTF-8''%D8%B9%D8%B1%D8%A8%D9%8A.mp4`
                        : null,
            },
        });

        const result = await advertisementsService.download('ad 1');

        expect(result.blob).toBe(bytes);
        expect(result.filename).toBe('عربي.mp4');
        expect(mocks.get).toHaveBeenCalledWith('/advertisements/ad%201/download', {
            responseType: 'blob',
            timeout: 180_000,
        });
    });

    it('falls back safely when an envelope has no data, and builds encoded download URLs', async () => {
        mocks.get.mockResolvedValue(apiResponse());

        await expect(advertisementsService.getPreview('ad-1')).resolves.toEqual({
            html: '',
            durationSec: 0,
            sandbox: '',
        });
        expect(advertisementsService.downloadUrl('ad 1')).toBe(
            `${config.apiUrl}/advertisements/ad%201/download`
        );
    });
});

describe('a response with no body', () => {
    it('does not crash the render start when the transport returns nothing', async () => {
        // A refused render can come back with no envelope at all. Reading .data off undefined threw
        // "Cannot read properties of undefined (reading 'data')" in the panel, which is the moment a
        // person needs one sentence about their allowance rather than a crash.
        mocks.post.mockResolvedValue({ data: undefined, status: 403, headers: {} });

        await expect(advertisementsService.startRender('ad-1', '720p')).resolves.toBeNull();
    });

});
