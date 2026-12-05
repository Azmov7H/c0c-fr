import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin AI operations (c0c-bake `GET /admin/ai-operations`).
 *
 * One row per model call or generation job: what ran, on which provider and
 * model, how long it took, what it cost in credits, and the error it left. This
 * is where a failed render or a stalled narration is traced to the call behind
 * it. Read only; cancel is a backend action that needs its own UI.
 */

export const AI_OPERATION_STATUSES = [
    'pending',
    'processing',
    'completed',
    'failed',
    'cancelled',
    'queued',
] as const;

export const AI_OPERATION_SOURCES = ['ai_request', 'generation_job'] as const;

export interface AdminAiOperationRow {
    id: string;
    source: string;
    operation: string;
    status: string;
    provider: string;
    model: string | null;
    userId: string;
    projectId: string | null;
    createdAt: string;
    startedAt: string | null;
    finishedAt: string | null;
    latencyMs: number | null;
    estimatedCredits: number | null;
    settledCredits: number | null;
    errorCode: string | null;
    errorMessage: string | null;
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
    providerCalls: number | null;
    jobId: string | null;
}

export interface AdminAiOperationsPage {
    data: AdminAiOperationRow[];
    meta: AdminPageMeta;
}

export const EMPTY_AI_OPERATIONS_PAGE: AdminAiOperationsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
