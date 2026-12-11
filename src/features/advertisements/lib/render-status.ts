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

/**
 * Why a render failed, in words a person can act on.
 *
 * The worker writes a code and a message written for whoever reads the log, and the panel printed
 * both verbatim: "The render failed: The composition changed after this render was queued; start a
 * new render." followed by COMPOSITION_CHANGED. A code is not an explanation, and a message written
 * for the log does not say what to do next. Each known code gets one sentence in the user's
 * language, and the code stays underneath for support.
 */
export const RENDER_FAILURE_CODES = [
    'COMPOSITION_CHANGED',
    'MOTION_COMPOSITION_INVALID',
    'STYLE_NOT_DRAWABLE',
    'ADVERTISEMENT_NOT_FOUND',
    'AUDIO_DOWNLOAD_FAILED',
    'AUDIO_TOO_LARGE',
    'AUDIO_URL_NOT_ALLOWED',
    'CLOUDINARY_BYTES_MISMATCH',
    'CLOUDINARY_VALIDATION_MISMATCH',
    'ENCODER_ERROR',
    'ENCODER_STALLED',
    'RENDER_FRAME_TIMEOUT',
    'RENDER_IMAGE_LOAD_FAILED',
    'WORKER_TIMEOUT',
    'RENDER_CANCELLED',
] as const;

export type RenderFailureCode = (typeof RENDER_FAILURE_CODES)[number];

/** The translation key for a code, or the generic one for a code this build does not know. */
export const renderFailureReasonKey = (code?: string | null): string => {
    const known = RENDER_FAILURE_CODES.find((candidate) => candidate === code);
    return known ? `render.failureReason.${known}` : 'render.failureReason.unknown';
};

/** What the person should do next, keyed the same way. */
export const renderFailureActionKey = (code?: string | null): string => {
    const retryable: readonly string[] = [
        'ENCODER_ERROR',
        'ENCODER_STALLED',
        'RENDER_FRAME_TIMEOUT',
        'WORKER_TIMEOUT',
        'RENDER_IMAGE_LOAD_FAILED',
        'AUDIO_DOWNLOAD_FAILED',
    ];
    const restart: readonly string[] = ['COMPOSITION_CHANGED', 'STYLE_NOT_DRAWABLE'];
    if (code && retryable.includes(code)) return 'render.failureAction.retry';
    if (code && restart.includes(code)) return 'render.failureAction.startAgain';
    return 'render.failureAction.none';
};

/**
 * The state the panel should show, when the job row and the finished file disagree.
 *
 * He watched a card say "queued, 0%" for a render whose file was already uploaded. The job row is
 * the truth about the worker, but the file is the truth about the outcome: if the advertisement
 * carries an MP4 that was written after this job started, the render finished, whatever the row
 * still says. Showing a finished render as queued is the one thing this panel must never do - it is
 * the state a person watches when they are deciding whether the platform works.
 */
export const renderStateForPanel = (
    job: { status: RenderJobStatus; startedAt?: string | null } | null | undefined,
    advertisement: { mp4Url: string | null; lastRenderedAt: string | null }
): RenderJobStatus | null => {
    if (!job) return null;
    if (!isActiveRenderStatus(job.status)) return job.status;
    const renderedAt = advertisement.lastRenderedAt ? Date.parse(advertisement.lastRenderedAt) : NaN;
    const startedAt = job.startedAt ? Date.parse(job.startedAt) : NaN;
    if (advertisement.mp4Url && Number.isFinite(renderedAt) && (!Number.isFinite(startedAt) || renderedAt >= startedAt)) {
        return 'completed';
    }
    return job.status;
};
