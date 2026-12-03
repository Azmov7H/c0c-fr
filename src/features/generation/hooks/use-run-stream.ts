'use client';

import { useEffect, useRef } from 'react';

import type { RunProgress } from '../types';

/**
 * Watch a run while it works.
 *
 * The server streams the same progress view the polling endpoints return, so a
 * stage lights up, a script section lands or a photo drops in at the moment it
 * happens — including during the long `execute` call that is doing the work.
 * Frames go to the caller; a stream that cannot stay open is closed and the
 * polling loop stays in charge.
 */
export function useRunStream(
    runId: string | null,
    onFrame: (frame: RunProgress) => void,
    enabled: boolean
): void {
    const frame = useRef(onFrame);
    useEffect(() => {
        frame.current = onFrame;
    }, [onFrame]);

    useEffect(() => {
        if (!runId || !enabled || typeof window === 'undefined') return;
        if (typeof window.EventSource === 'undefined') return;

        const source = new window.EventSource(`/api/v1/generation-runs/${runId}/stream`, {
            withCredentials: true,
        });
        const apply = (event: Event) => {
            try {
                frame.current(JSON.parse((event as MessageEvent<string>).data) as RunProgress);
            } catch {
                // A malformed frame is skipped; the next one replaces it anyway.
            }
        };
        source.addEventListener('progress', apply);
        source.addEventListener('done', apply);
        source.onerror = () => source.close();

        return () => {
            source.removeEventListener('progress', apply);
            source.removeEventListener('done', apply);
            source.close();
        };
    }, [runId, enabled]);
}
