import apiClient, { type ApiEnvelope } from '@/services/api-client';

import type { FinalizeResult, GenerationInput, RunProgress } from '../types';

/**
 * Frontend seam for the streamed generation workflow. Paths omit `/api/v1`: the Next rewrite
 * adds it. A run is created once, then `execute` is called until it is ready or failed (each call
 * runs steps inside a server time budget and is safe to repeat).
 */
const unwrap = (envelope: ApiEnvelope<RunProgress>): RunProgress => {
    if (!envelope.data) throw new Error('Empty generation run response');
    return envelope.data;
};

const newIdempotencyKey = (): string =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `generation-${crypto.randomUUID()}`
        : `generation-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const generationService = {
    create: async (input: GenerationInput, idempotencyKey: string = newIdempotencyKey()): Promise<RunProgress> => {
        const response = await apiClient.post<ApiEnvelope<RunProgress>>('/generation-runs', input, {
            headers: { 'Idempotency-Key': idempotencyKey },
        });
        return unwrap(response.data);
    },

    get: async (id: string): Promise<RunProgress> => {
        const response = await apiClient.get<ApiEnvelope<RunProgress>>(
            `/generation-runs/${encodeURIComponent(id)}`
        );
        return unwrap(response.data);
    },

    execute: async (id: string): Promise<RunProgress> => {
        const response = await apiClient.post<ApiEnvelope<RunProgress>>(
            `/generation-runs/${encodeURIComponent(id)}/execute`
        );
        return unwrap(response.data);
    },

    /**
     * Turns a ready run into the project, narration asset and advertisement the render path uses.
     * Safe to repeat (the server returns the same advertisement). It does not render and does not spend.
     */
    finalize: async (id: string): Promise<FinalizeResult> => {
        const response = await apiClient.post<ApiEnvelope<FinalizeResult>>(
            `/generation-runs/${encodeURIComponent(id)}/finalize`
        );
        if (!response.data.data) throw new Error('Empty finalize response');
        return response.data.data;
    },
};
