import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin preparation visibility (c0c-bake `GET /admin/preparations`).
 *
 * Every asset a project needs is prepared by a backend worker. A resource that
 * stalls or fails only shows on that project's own page, so this list is the one
 * place an admin can find a broken voice-over or a dead image step without
 * opening projects one by one.
 */

export const PREPARATION_STATUSES = [
    'pending',
    'queued',
    'processing',
    'completed',
    'failed',
] as const;

export const PREPARATION_KINDS = ['script', 'voiceover', 'music', 'images', 'sfx', 'seo'] as const;

export interface AdminPreparationResource {
    kind: string;
    status: string;
    attempts: number;
    errorCode: string;
    errorMessage: string;
    updatedAt: string | null;
}

export interface AdminPreparationRow {
    id: string;
    projectId: string;
    title: string;
    status: string;
    lastError: string;
    updatedAt: string;
    resources: AdminPreparationResource[];
}

export interface AdminPreparationsPage {
    data: AdminPreparationRow[];
    meta: AdminPageMeta;
}

export const EMPTY_PREPARATIONS_PAGE: AdminPreparationsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
