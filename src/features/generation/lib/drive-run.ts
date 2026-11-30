import type { RunProgress } from '../types';

export const isTerminal = (status: RunProgress['status']): boolean =>
    status === 'ready' || status === 'failed';

export interface DriveRunOptions {
    /** Runs or resumes the steps on the server and returns the new progress. */
    execute: (id: string) => Promise<RunProgress>;
    onProgress: (progress: RunProgress) => void;
    signal?: AbortSignal;
    /** Safety stop so a stuck run cannot loop forever. */
    maxCalls?: number;
    /** Pause between calls that did not finish the run. */
    pauseMs?: number;
    sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
    new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Keeps calling `execute` until the run is ready or failed. Each call resumes where the last stopped,
 * so a time-limited server still finishes the whole workflow. Returns the last progress seen.
 */
export async function driveRun(first: RunProgress, options: DriveRunOptions): Promise<RunProgress> {
    const { execute, onProgress, signal, maxCalls = 40, pauseMs = 500, sleep = defaultSleep } = options;
    let current = first;
    onProgress(current);
    let calls = 0;
    while (!isTerminal(current.status)) {
        if (signal?.aborted) return current;
        if (calls >= maxCalls) {
            throw new Error('GENERATION_RUN_STALLED');
        }
        calls += 1;
        current = await execute(current.id);
        onProgress(current);
        if (!isTerminal(current.status)) await sleep(pauseMs);
    }
    return current;
}
