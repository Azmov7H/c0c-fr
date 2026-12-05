import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin project list (c0c-bake `GET /admin/projects`).
 *
 * The support view of every project: who owns it, where it sits in the pipeline,
 * and how much it has produced. Read only — moderation actions stay on the
 * backend until there is a UI that can ask for a reason.
 */

export const PROJECT_STATUSES = ['draft', 'processing', 'completed', 'archived'] as const;

export const PROJECT_PLATFORMS = ['youtube', 'tiktok', 'instagram', 'facebook'] as const;

export interface AdminProjectRow {
    id: string;
    title: string;
    owner: { id: string; email: string } | null;
    platform: string;
    status: string;
    isDeleted: boolean;
    createdAt: string;
    updatedAt: string;
    counts: { assets: number; scripts: number; thumbnails: number; audio: number };
}

export interface AdminProjectsPage {
    data: AdminProjectRow[];
    meta: AdminPageMeta;
}

export const EMPTY_PROJECTS_PAGE: AdminProjectsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
