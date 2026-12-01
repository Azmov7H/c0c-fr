import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/services/api-client';

import { generationService } from './generation.service';
import type { GenerationInput, RunProgress } from '../types';

vi.mock('@/services/api-client', () => ({
    default: { get: vi.fn(), post: vi.fn() },
}));

const post = vi.mocked(apiClient.post);
const get = vi.mocked(apiClient.get);

const input: GenerationInput = {
    projectName: 'Launch teaser',
    platform: 'youtube',
    durationSec: 30,
    language: 'ar-EG',
    style: 'promo',
};

const run: RunProgress = {
    id: 'run-9',
    status: 'queued',
    progress: 0,
    steps: [],
    canGenerateVideo: false,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe('generationService', () => {
    it('creates a run with an idempotency key and unwraps the envelope', async () => {
        post.mockResolvedValueOnce({ data: { success: true, data: run }, status: 201, headers: new Headers() });
        await expect(generationService.create(input, 'key-1')).resolves.toEqual(run);
        expect(post).toHaveBeenCalledWith('/generation-runs', input, {
            headers: { 'Idempotency-Key': 'key-1' },
        });
    });

    it('generates an idempotency key when the caller does not supply one', async () => {
        post.mockResolvedValueOnce({ data: { success: true, data: run }, status: 201, headers: new Headers() });
        await generationService.create(input);
        const options = post.mock.calls[0][2] as { headers: Record<string, string> };
        expect(options.headers['Idempotency-Key']).toMatch(/^generation-/);
    });

    it('reads one run by id', async () => {
        get.mockResolvedValueOnce({ data: { success: true, data: run }, status: 200, headers: new Headers() });
        await expect(generationService.get('run-9')).resolves.toEqual(run);
        expect(get).toHaveBeenCalledWith('/generation-runs/run-9');
    });

    it('advances a run by executing the next slice', async () => {
        const ready = { ...run, status: 'ready' as const, progress: 100 };
        post.mockResolvedValueOnce({ data: { success: true, data: ready }, status: 200, headers: new Headers() });
        await expect(generationService.execute('run-9')).resolves.toEqual(ready);
        expect(post).toHaveBeenCalledWith('/generation-runs/run-9/execute');
    });

    it('fails loudly on an empty envelope', async () => {
        get.mockResolvedValueOnce({ data: { success: true }, status: 200, headers: new Headers() });
        await expect(generationService.get('run-9')).rejects.toThrow('Empty generation run response');
    });

    it('finalizes a run with a bare POST (no render, no body) and unwraps the result', async () => {
        const result = { created: true, advertisementId: 'ad-1', projectId: 'p-1', audioAssetId: 'a-1' };
        post.mockResolvedValueOnce({ data: { success: true, data: result }, status: 201, headers: new Headers() });
        await expect(generationService.finalize('run 9')).resolves.toEqual(result);
        expect(post).toHaveBeenCalledTimes(1);
        expect(post).toHaveBeenCalledWith('/generation-runs/run%209/finalize');
    });

    it('rejects an empty finalize response instead of inventing an advertisement', async () => {
        post.mockResolvedValueOnce({ data: { success: true }, status: 200, headers: new Headers() });
        await expect(generationService.finalize('run-9')).rejects.toThrow();
    });
});
