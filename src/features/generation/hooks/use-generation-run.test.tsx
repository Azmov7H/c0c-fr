// @vitest-environment jsdom
/**
 * The hook owns the whole streamed flow: create once, then execute until the run
 * is ready or failed, with the abort path releasing the component's unmount.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generationService } from '../services/generation.service';
import type { GenerationInput, RunProgress } from '../types';
import { useGenerationRun } from './use-generation-run';

vi.mock('../services/generation.service', () => ({
    generationService: { create: vi.fn(), get: vi.fn(), execute: vi.fn() },
}));

const create = vi.mocked(generationService.create);
const execute = vi.mocked(generationService.execute);
const get = vi.mocked(generationService.get);

const input: GenerationInput = {
    projectName: 'Launch teaser',
    platform: 'youtube',
    durationSec: 30,
    language: 'ar-EG',
    style: 'promo',
};

const progress = (status: RunProgress['status'], percent: number): RunProgress => ({
    id: 'run-1',
    status,
    progress: percent,
    steps: [],
    canGenerateVideo: false,
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe('useGenerationRun', () => {
    it('creates the run and drives it to ready', async () => {
        create.mockResolvedValueOnce(progress('queued', 0));
        execute
            .mockResolvedValueOnce(progress('running', 50))
            .mockResolvedValueOnce(progress('ready', 100));

        const { result } = renderHook(() => useGenerationRun());
        expect(result.current.phase).toBe('idle');

        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('ready'));
        expect(create).toHaveBeenCalledWith(input);
        expect(execute).toHaveBeenCalledTimes(2);
        expect(result.current.progress?.progress).toBe(100);
        expect(result.current.errorCode).toBeNull();
    });

    it('reports the backend code when the run cannot be created', async () => {
        create.mockRejectedValueOnce({
            response: { data: { error: { code: 'QUOTA_EXCEEDED', message: 'No credits' } } },
        });

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('failed'));
        expect(result.current.errorCode).toBe('QUOTA_EXCEEDED');
        expect(execute).not.toHaveBeenCalled();
    });

    it('lands on failed without an error code when a step fails mid-run', async () => {
        create.mockResolvedValueOnce(progress('running', 10));
        execute.mockResolvedValueOnce(progress('failed', 40));

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('failed'));
        expect(result.current.errorCode).toBeNull();
        expect(result.current.progress?.progress).toBe(40);
    });

    it('keeps driving when one execute request fails but the run is still going', async () => {
        create.mockResolvedValueOnce(progress('running', 10));
        execute
            .mockRejectedValueOnce(new Error('504 Gateway Timeout'))
            .mockResolvedValueOnce(progress('ready', 100));
        get.mockResolvedValueOnce(progress('running', 92));

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('ready'));
        expect(get).toHaveBeenCalledWith('run-1');
        expect(result.current.errorCode).toBeNull();
    });

    it('believes the run when a failed request turns out to have finished it', async () => {
        create.mockResolvedValueOnce(progress('running', 10));
        execute.mockRejectedValueOnce(new Error('network error'));
        get.mockResolvedValueOnce(progress('ready', 100));

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('ready'));
        expect(execute).toHaveBeenCalledTimes(1);
        expect(result.current.progress?.progress).toBe(100);
    });

    it('gives up after repeated request failures', async () => {
        create.mockResolvedValueOnce(progress('running', 10));
        execute.mockRejectedValue(new Error('504 Gateway Timeout'));
        get.mockResolvedValue(progress('running', 50));

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });

        await waitFor(() => expect(result.current.phase).toBe('failed'));
        expect(execute).toHaveBeenCalledTimes(3);
    });

    it('resets back to idle', async () => {
        create.mockResolvedValueOnce(progress('ready', 100));

        const { result } = renderHook(() => useGenerationRun());
        await act(async () => {
            await result.current.start(input);
        });
        await waitFor(() => expect(result.current.phase).toBe('ready'));

        act(() => result.current.reset());
        expect(result.current.phase).toBe('idle');
        expect(result.current.progress).toBeNull();
        expect(result.current.errorCode).toBeNull();
    });

    it('aborts the in-flight run when the component unmounts', async () => {
        let resolveExecute: ((value: RunProgress) => void) | undefined;
        create.mockResolvedValueOnce(progress('running', 5));
        execute.mockImplementationOnce(
            () => new Promise<RunProgress>((resolve) => {
                resolveExecute = resolve;
            })
        );

        const { result, unmount } = renderHook(() => useGenerationRun());
        let started: Promise<void> | undefined;
        act(() => {
            started = result.current.start(input);
        });
        await waitFor(() => expect(execute).toHaveBeenCalled());

        unmount();
        await act(async () => {
            resolveExecute?.(progress('ready', 100));
            await started;
        });

        expect(result.current.phase).not.toBe('ready');
    });
});
