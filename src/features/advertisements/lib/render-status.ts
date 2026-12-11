import type { RenderJobStatus } from '../types';

export const TERMINAL_RENDER_STATUSES: readonly RenderJobStatus[] = [
    'completed',
    'failed',
    'cancelled',
];

export const isTerminalRenderStatus = (status?: RenderJobStatus): boolean =>
    !!status && TERMINAL_RENDER_STATUSES.includes(status);

export const isActiveRenderStatus = (status?: RenderJobStatus): boolean =>
    !!status && !isTerminalRenderStatus(status);

/** Poll fast while a job is live; stop entirely once it reaches a terminal state. */
export const renderPollIntervalMs = (status?: RenderJobStatus): number | false =>
    isTerminalRenderStatus(status) ? false : 2_000;

/**
 * HTTP fallback for the render-job list: sockets are an optimisation, so the
 * list keeps polling while any job is live and goes quiet when all are terminal.
 */
export const renderJobListPollInterval = (
    jobs: readonly { status: RenderJobStatus }[]
): number | false => {
    const active = jobs.find((job) => isActiveRenderStatus(job.status));
    return active ? renderPollIntervalMs(active.status) : false;
};

/**
 * Poll the ad while its narration is still being measured, and stop the moment it is not.
 *
 * The measuring stage reads a server-rendered snapshot, so without this it shows whatever was true
 * when the page loaded - "queued" for the whole measurement, then nothing. It stops on done and on
 * failed, and on an ad with no measurement at all, so no timer runs on a page nobody is watching.
 */
export const alignmentPollIntervalMs = (
    alignment: { status: 'queued' | 'running' | 'done' | 'failed' } | null | undefined
): number | false => {
    if (!alignment) return false;
    return alignment.status === 'queued' || alignment.status === 'running' ? 3_000 : false;
};

/**
 * A failed refetch must not stop the clock.
 *
 * A panel that quietly stops polling after one bad response told him his render had not started
 * while the file was already uploaded. On error the query keeps trying on a slower beat instead of
 * going quiet, and goes back to the normal cadence as soon as a fetch lands.
 */
export const pollIntervalAfterError = (queryStatus: string, base: number | false): number | false =>
    queryStatus === 'error' ? 5_000 : base;
