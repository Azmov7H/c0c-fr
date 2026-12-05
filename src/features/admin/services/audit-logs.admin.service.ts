import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin audit log (c0c-bake `GET /admin/audit-logs`).
 *
 * Every privileged write in the backend leaves a row here: who did it, what the
 * action was, what it touched and why. The list is the only place an admin can
 * answer "who changed this, and when" without opening the database, so the page
 * shows the reason and the request id inline instead of hiding them behind a
 * detail view.
 *
 * Read only: the backend re-checks `audit.read`, and financial fields are
 * masked there for an admin without `audit.financial.read`.
 */

export const AUDIT_OUTCOMES = ['success', 'failed'] as const;

export interface AdminAuditActor {
    id: string;
    email: string;
    role: string;
}

export interface AdminAuditRow {
    id: string;
    action: string;
    actor: AdminAuditActor | null;
    targetId: string | null;
    projectId: string | null;
    reason: string | null;
    outcome: string | null;
    requestId: string | null;
    ip: string | null;
    createdAt: string;
}

export interface AdminAuditLogsPage {
    data: AdminAuditRow[];
    meta: AdminPageMeta;
}

export const EMPTY_AUDIT_LOGS_PAGE: AdminAuditLogsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
