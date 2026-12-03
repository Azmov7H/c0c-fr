import { adminApiRequest } from './users.admin.service';

/**
 * Admin write calls for quotas and renders (c0c-bake `POST /admin/quotas/:userId/{reset,adjust}`,
 * `POST /admin/renders/:id/{retry,cancel}`). Each needs a step-up token, an `Idempotency-Key`
 * of 8+ characters and a written reason of 10+ characters.
 */
const withKey = (key: string): RequestInit => ({ headers: { 'Idempotency-Key': key } });

export interface QuotaTarget {
    feature: string;
    month: string;
    reason: string;
}

export const adminActionsService = {
    resetQuota(userId: string, body: QuotaTarget, key: string, token?: string | null) {
        return adminApiRequest(
            `/admin/quotas/${userId}/reset`,
            { method: 'POST', body: JSON.stringify(body), ...withKey(key) },
            token,
        );
    },
    adjustQuota(userId: string, body: QuotaTarget & { units: number }, key: string, token?: string | null) {
        return adminApiRequest(
            `/admin/quotas/${userId}/adjust`,
            { method: 'POST', body: JSON.stringify(body), ...withKey(key) },
            token,
        );
    },
    retryRender(id: string, body: { reason: string }, key: string, token?: string | null) {
        return adminApiRequest(
            `/admin/renders/${id}/retry`,
            { method: 'POST', body: JSON.stringify(body), ...withKey(key) },
            token,
        );
    },
    cancelRender(id: string, body: { reason: string }, key: string, token?: string | null) {
        return adminApiRequest(
            `/admin/renders/${id}/cancel`,
            { method: 'POST', body: JSON.stringify(body), ...withKey(key) },
            token,
        );
    },
};

/** Render states a job can still be cancelled from. */
export function isCancellableRender(status: string): boolean {
    return !['completed', 'failed', 'cancelled'].includes(status);
}

/** Valid adjust amount: a whole number from -1000 to 1000, not 0. */
export function isValidAdjustUnits(value: number): boolean {
    return Number.isInteger(value) && value !== 0 && value >= -1000 && value <= 1000;
}

export const REASON_MIN = 10;
