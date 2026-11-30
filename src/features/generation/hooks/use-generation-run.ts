'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { toApiError } from '@/lib/api-error';

import { driveRun } from '../lib/drive-run';
import { generationService } from '../services/generation.service';
import type { GenerationInput, RunProgress } from '../types';

export type GenerationPhase = 'idle' | 'creating' | 'running' | 'ready' | 'failed';

export interface UseGenerationRun {
    phase: GenerationPhase;
    progress: RunProgress | null;
    errorCode: string | null;
    start: (input: GenerationInput) => Promise<void>;
    reset: () => void;
}

/** Creates a generation run and drives it to the end while exposing live progress. */
export function useGenerationRun(): UseGenerationRun {
    const [phase, setPhase] = useState<GenerationPhase>('idle');
    const [progress, setProgress] = useState<RunProgress | null>(null);
    const [errorCode, setErrorCode] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => () => abortRef.current?.abort(), []);

    const reset = useCallback(() => {
        abortRef.current?.abort();
        abortRef.current = null;
        setPhase('idle');
        setProgress(null);
        setErrorCode(null);
    }, []);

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
            setPhase('running');
            const last = await driveRun(created, {
                execute: generationService.execute,
                onProgress: (next) => {
                    if (!controller.signal.aborted) setProgress(next);
                },
                signal: controller.signal,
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
