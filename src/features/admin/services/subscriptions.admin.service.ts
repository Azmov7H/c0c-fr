import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/**
 * Admin subscriptions (c0c-bake `GET /admin/subscriptions`).
 *
 * Which plan each account is on, whether Stripe manages it, and when the paid
 * period ends. Read only: cancel and reconcile are backend actions that need a
 * reason, and this screen does not offer them.
 */

export const SUBSCRIPTION_STATUSES = [
    'active',
    'trialing',
    'past_due',
    'canceled',
    'incomplete',
    'incomplete_expired',
    'unpaid',
] as const;

export const SUBSCRIPTION_PLANS = ['starter', 'pro', 'studio'] as const;

export interface AdminSubscriptionRow {
    id: string;
    userId: string;
    userEmail: string;
    plan: string;
    status: string;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    stripePriceId: string | null;
    managedByStripe: boolean;
}

export interface AdminSubscriptionsPage {
    data: AdminSubscriptionRow[];
    meta: AdminPageMeta;
}

export const EMPTY_SUBSCRIPTIONS_PAGE: AdminSubscriptionsPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};
