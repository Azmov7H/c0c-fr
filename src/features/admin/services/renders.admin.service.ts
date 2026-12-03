import type { AdminPageMeta } from './quotas.admin.service';

/** Render job statuses (c0c-bake `RENDER_JOB_STATUSES`). */
export const RENDER_STATUSES = [
    'queued',
    'rendering',
    'processing-audio',
    'finalizing',
    'completed',
    'failed',
    'cancelled',
] as const;

export interface AdminRenderRow {
    id: string;
    userId: string;
    userEmail: string;
    plan: string;
    status: string;
    attempt: number;
    maxAttempts: number;
    progress: { percent: number; stage: string; frame: number; totalFrames: number };
    error: { code: string; message: string; retryable: boolean } | null;
    /** false on a failed or cancelled job means the unit went back to the user. */
    quotaReserved: boolean;
    createdAt: string;
    completedAt: string | null;
    failedAt: string | null;
}

export interface AdminRendersPage {
    data: AdminRenderRow[];
    meta: AdminPageMeta;
}

export interface AdminRenderFailure {
    code: string;
    retryable: boolean;
    count: number;
    lastAt: string | null;
    sampleMessage: string;
}

export interface AdminRenderStats {
    windowHours: number;
    byStatus: Record<string, number>;
    total: number;
    failuresByCode: AdminRenderFailure[];
}
