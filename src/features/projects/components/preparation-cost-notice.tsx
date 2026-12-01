'use client';

import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useBillingSummary } from '@/features/billing/hooks/use-billing';
import { quotaFor, usageFor } from '@/features/billing/lib/entitlements';
import apiClient from '@/services/api-client';
import type { ApiResponse } from '@/types';

interface PreparationCost {
    feature: string;
    unitsPerResource: number;
    maxUnits: number;
}

async function fetchPreparationCost(): Promise<PreparationCost> {
    const response = await apiClient.get<ApiResponse<PreparationCost>>('/preparation-cost');
    return response.data.data;
}

/**
 * #133 — the new project starts its automatic preparation (script,
 * voiceover, music, images, sound effects, SEO) as soon as it is created.
 * Say so, with the server's own maximum unit cost, BEFORE the user confirms.
 * The number is a ceiling: the server refunds a unit when a step is skipped
 * or an existing asset is reused. If the cost cannot be read, the notice
 * still says it will use generations, without inventing a number.
 */
export function PreparationCostNotice() {
    const t = useTranslations('projects');
    const cost = useQuery({
        queryKey: ['preparation', 'cost'],
        queryFn: fetchPreparationCost,
        staleTime: 5 * 60_000,
    });
    const billing = useBillingSummary();

    const max = cost.data?.maxUnits;
    const usage = usageFor(billing.data, 'ai.generation');
    const limit = usage?.limit ?? quotaFor(billing.data, 'ai.generation');
    const remaining =
        usage?.remaining ?? (limit === null ? null : Math.max(0, limit - (usage?.used ?? 0)));

    return (
        <div
            role="note"
            data-testid="preparation-cost-notice"
            className="mt-4 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm"
        >
            <Zap className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1">
                <p className="font-medium">
                    {max === undefined
                        ? t('steps.review.autostartUnknown')
                        : t('steps.review.autostartCost', { max })}
                </p>
                <p className="text-muted-foreground">{t('steps.review.autostartRefund')}</p>
                {max !== undefined && remaining !== null && billing.data ? (
                    <p className="text-muted-foreground">
                        {t('steps.review.autostartRemaining', { remaining })}
                    </p>
                ) : null}
            </div>
        </div>
    );
}
