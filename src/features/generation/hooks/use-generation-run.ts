'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { toApiError } from '@/lib/api-error';

import { driveRun, isTerminal } from '../lib/drive-run';
import { generationService } from '../services/generation.service';
import type { GenerationInput, RunProgress } from '../types';
import { useRunStream } from './use-run-stream';

export type GenerationPhase = 'idle' | 'creating' | 'running' | 'ready' | 'failed';

export interface UseGenerationRun {
    phase: GenerationPhase;
    progress: RunProgress | null;
    errorCode: string | null;
    start: (input: GenerationInput) => Promise<void>;
    reset: () => void;
}

/** How many failed requests a run may survive before the view gives up on it. */
export const MAX_REQUEST_FAILURES = 3;

/**
 * Drives a run, but believes the run rather than the request.
 *
 * The last step runs long enough that the execute request can hit the platform's
 * edge timeout while the run itself is fine. A thrown request is therefore not a
 * failed generation: read the run back, report what it says, and keep driving if
 * it is still going. Only a run the server reports as failed — or repeated
 * request failures — mark the view failed, so a working run never looks broken.
 */
async function driveWithRecovery(
    first: RunProgress,
    controller: AbortController,
    onProgress: (progress: RunProgress) => void
): Promise<RunProgress> {
    let current = first;
    let failures = 0;
    for (;;) {
        try {
            return await driveRun(current, {
                execute: generationService.execute,
                onProgress,
                signal: controller.signal,
            });
        } catch (error) {
            if (controller.signal.aborted) return current;
            let fresh: RunProgress | null = null;
            try {
                fresh = await generationService.get(current.id);
            } catch {
                fresh = null;
            }
            if (fresh) {
                onProgress(fresh);
                if (isTerminal(fresh.status)) return fresh;
                current = fresh;
            }
            failures += 1;
            if (failures >= MAX_REQUEST_FAILURES) throw error;
            await new Promise((resolve) => setTimeout(resolve, 800));
        }
    }
}

/** Creates a generation run and drives it to the end while exposing live progress. */
export function useGenerationRun(): UseGenerationRun {
    const [phase, setPhase] = useState<GenerationPhase>('idle');
    const [progress, setProgress] = useState<RunProgress | null>(null);
    const [errorCode, setErrorCode] = useState<string | null>(null);
    const [runId, setRunId] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => () => abortRef.current?.abort(), []);

    const reset = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = null;
        setRunId(null);
        setPhase('idle');
        setProgress(null);
        setErrorCode(null);
    }, []);

    /**
     * A streamed frame is the same document the polling calls return, only sooner.
     * Once the run is terminal a later, older frame never undoes that: the execute
     * response that finished the run stays the truth.
     */
    const onFrame = useCallback((frame: RunProgress) => {
        if (abortRef.current?.signal.aborted) return;
        setProgress((previous) => {
            if (previous && isTerminal(previous.status) && !isTerminal(frame.status)) return previous;
            return frame;
        });
        if (isTerminal(frame.status)) setPhase(frame.status === 'ready' ? 'ready' : 'failed');
    }, []);

    useRunStream(runId, onFrame, phase === 'creating' || phase === 'running');

    const start = useCallback(async (input: GenerationInput) => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setErrorCode(null);
        setProgress(null);
        setPhase('creating');
        try {
            const created = await generationService.create(input);
            if (controller.signal.aborted) return;
            setRunId(created.id);
            setPhase('running');
            const last = await driveWithRecovery(created, controller, (next) => {
                if (!controller.signal.aborted) setProgress(next);
            });
            if (controller.signal.aborted) return;
            setPhase(last.status === 'ready' ? 'ready' : 'failed');
        } catch (error) {
            if (controller.signal.aborted) return;
            setErrorCode(toApiError(error, '').code);
            setPhase('failed');
        }
    }, []);

    return { phase, progress, errorCode, start, reset };
}
