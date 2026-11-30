import { describe, expect, it, vi } from 'vitest';

import { driveRun, isTerminal } from './drive-run';
import type { RunProgress } from '../types';

const progress = (status: RunProgress['status'], percent = 0): RunProgress => ({
    id: 'run-1',
    status,
    progress: percent,
    steps: [],
    canGenerateVideo: false,
});

const noSleep = async () => {};

describe('isTerminal', () => {
    it('stops on ready and failed only', () => {
        expect(isTerminal('ready')).toBe(true);
        expect(isTerminal('failed')).toBe(true);
        expect(isTerminal('queued')).toBe(false);
        expect(isTerminal('running')).toBe(false);
    });
});

describe('driveRun', () => {
    it('does not call execute when the run is already ready', async () => {
        const execute = vi.fn();
        const onProgress = vi.fn();
        const result = await driveRun(progress('ready', 100), { execute, onProgress, sleep: noSleep });
        expect(result.status).toBe('ready');
        expect(execute).not.toHaveBeenCalled();
        expect(onProgress).toHaveBeenCalledTimes(1);
    });

    it('calls execute until the run is ready and reports every step of progress', async () => {
        const execute = vi
            .fn()
            .mockResolvedValueOnce(progress('running', 20))
            .mockResolvedValueOnce(progress('running', 60))
            .mockResolvedValueOnce(progress('ready', 100));
        const seen: number[] = [];
        const result = await driveRun(progress('queued', 0), {
            execute,
            onProgress: (next) => seen.push(next.progress),
            sleep: noSleep,
        });
        expect(execute).toHaveBeenCalledTimes(3);
        expect(execute).toHaveBeenCalledWith('run-1');
        expect(seen).toEqual([0, 20, 60, 100]);
        expect(result.status).toBe('ready');
    });

    it('stops at failed and returns it', async () => {
        const execute = vi.fn().mockResolvedValueOnce(progress('failed', 40));
        const result = await driveRun(progress('running', 10), {
            execute,
            onProgress: vi.fn(),
            sleep: noSleep,
        });
        expect(result.status).toBe('failed');
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it('stops when the signal is aborted', async () => {
        const controller = new AbortController();
        controller.abort();
        const execute = vi.fn();
        const result = await driveRun(progress('running', 10), {
            execute,
            onProgress: vi.fn(),
            signal: controller.signal,
            sleep: noSleep,
        });
        expect(execute).not.toHaveBeenCalled();
        expect(result.status).toBe('running');
    });

    it('refuses to loop forever when the server never finishes', async () => {
        const execute = vi.fn().mockResolvedValue(progress('running', 50));
        await expect(
            driveRun(progress('running', 0), { execute, onProgress: vi.fn(), maxCalls: 2, sleep: noSleep })
        ).rejects.toThrow('GENERATION_RUN_STALLED');
        expect(execute).toHaveBeenCalledTimes(2);
    });
});
