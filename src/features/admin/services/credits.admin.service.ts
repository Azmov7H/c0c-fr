import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin credit accounts (c0c-bake `GET /admin/credits/accounts`).
 *
 * Credits are money: each row is a balance, the part of it currently held by a
 * running job, and the last movement that touched it. The anomaly list is a
 * separate read and stays out of this screen until it has a home.
 */

export interface AdminCreditMovement {
    kind: string;
    amount: number;
    createdAt: string;
}

export interface AdminCreditAccountRow {
    userId: string;
    userEmail: string;
    plan: string;
    balance: number;
    held: number;
    period: string;
    resetAt: string;
    updatedAt: string;
    lastMovement: AdminCreditMovement | null;
}

export interface AdminCreditsPage {
    data: AdminCreditAccountRow[];
    meta: AdminPageMeta;
}

export const EMPTY_CREDITS_PAGE: AdminCreditsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
