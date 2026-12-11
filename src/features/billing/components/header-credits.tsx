'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Zap } from 'lucide-react';
import { useBillingSummary } from '../hooks/use-billing';
import { usageFor, quotaFor } from '../lib/entitlements';

/**
 * Header remaining-credits indicator (#95). Server numbers only: the
 * remaining `ai.generation` allowance from GET /billing/subscription.
 * Links to the billing page. While the numbers load or are unavailable it
 * shows a plain "Credits" label instead of inventing a count.
 */
export function HeaderCredits() {
    const t = useTranslations('common');
    const billing = useBillingSummary();
    const usage = usageFor(billing.data, 'ai.generation');
    const limit = usage?.limit ?? quotaFor(billing.data, 'ai.generation');
    const remaining =
        usage?.remaining ?? (limit === null ? null : Math.max(0, limit - (usage?.used ?? 0)));
    const known = billing.data !== undefined && remaining !== null;
    const label = known ? t('credits.remaining', { remaining }) : t('credits.label');

    return (
        <Link
            href="/settings/billing"
            aria-label={known ? t('credits.ariaRemaining', { remaining }) : t('credits.label')}
            data-testid="header-credits"
            className="inline-flex h-9 max-md:h-11 items-center gap-1.5 rounded-lg border border-input bg-background px-3 max-sm:px-2 text-xs font-semibold shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
        >
            <Zap className="h-3.5 w-3.5 shrink-0 text-primary" />
            {/* On a phone the words cost the width the count needs: the number alone, with the
                label kept for anyone reading it aloud. */}
            <span className="max-sm:hidden">{label}</span>
            {known ? <span className="hidden tabular-nums max-sm:inline">{remaining}</span> : null}
        </Link>
    );
}
