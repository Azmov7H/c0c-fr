import { useTranslations } from 'next-intl';

import { useUrlLocale } from '@/i18n/locale';
import { AlertTriangle } from 'lucide-react';

import { Progress } from '@/components/ui/progress';
import { usagePercent } from '../lib/entitlements';
import { formatCount, formatDate } from '../lib/format';
import { buildPricingCopy } from '../lib/pricing-copy';
import type { BillingSummary, UsageRow } from '../types';

interface UsageSummaryProps {
    summary: BillingSummary;
}

function usageRows(summary: BillingSummary, quotaOrder: string[]): UsageRow[] {
    const rows = [...summary.usage];
    if (!rows.some((row) => row.feature === 'ai.generation')) {
        const limit = summary.quota['ai.generation'] ?? null;
        rows.unshift({
            feature: 'ai.generation',
            month: '',
            used: 0,
            limit,
            remaining: limit === null ? null : limit,
            resetAt: summary.renewalDate ?? '',
        });
    }
    return rows.sort(
        (a, b) =>
            quotaOrder.indexOf(a.feature) - quotaOrder.indexOf(b.feature)
    );
}

export function UsageSummary({ summary }: UsageSummaryProps) {
    const locale = useUrlLocale();
    // AR-023: the quota labels and the "Unlimited" word are the catalogue's
    // copy; the counters are the code's.
    const t = useTranslations('pricing');
    const billingT = useTranslations('billing');
    const copy = buildPricingCopy(t);
    const rows = usageRows(summary, copy.quotaOrder());
    const limitRows = Object.entries(summary.quota).filter(
        ([key]) => !rows.some((row) => row.feature === key)
    );

    return (
        <section className="space-y-6" aria-labelledby="usage-heading">
            <div>
                <h2 id="usage-heading" className="text-lg font-semibold">
                    {billingT('usage.title')}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    {billingT('usage.description')}
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                {rows.map((row) => {
                    const label = copy.quotaLabel(row.feature);
                    const limit = row.limit;
                    const percent = usagePercent(row.used, limit);
                    // Zero is not "exhausted": a feature the plan does not include
                    // has not been used up, and telling him it has is the wrong
                    // answer to "what can I do".
                    const notIncluded = limit === 0;
                    const exhausted = limit !== null && limit > 0 && row.used >= limit;

                    return (
                        <div key={row.feature} className="rounded-xl border border-border/60 p-4">
                            <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-medium">{label}</p>
                                <p className="text-sm tabular-nums text-muted-foreground">
                                    {limit === null
                                        ? copy.limit(null, locale)
                                        : notIncluded
                                          ? copy.limit(0, locale)
                                          : `${formatCount(row.used, locale)} / ${formatCount(limit, locale)}`}
                                </p>
                            </div>
                            {notIncluded ? (
                                <p className="mt-2 text-xs text-muted-foreground">
                                    {billingT('usage.notIncluded')}
                                </p>
                            ) : limit === null ? (
                                <p className="mt-2 text-xs text-muted-foreground">
                                    {billingT('usage.noCap')}
                                </p>
                            ) : (
                                <>
                                    <Progress
                                        className="mt-3"
                                        value={percent}
                                        aria-label={billingT('usage.progressLabel', {
                                            label,
                                            percent,
                                        })}
                                    />
                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                                        <span>
                                            {billingT('usage.used', { percent })}
                                        </span>
                                        <span>
                                            {billingT('usage.resets', {
                                                date: formatDate(
                                                    row.resetAt || summary.renewalDate,
                                                    locale,
                                                    billingT('usage.endOfPeriod')
                                                ),
                                            })}
                                        </span>
                                    </div>
                                    {exhausted ? (
                                        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-warning">
                                            <AlertTriangle className="size-3.5" aria-hidden />
                                            {billingT('usage.exhausted')}
                                        </p>
                                    ) : null}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>

            {limitRows.length > 0 ? (
                <div>
                    <h3 className="text-sm font-semibold">{billingT('usage.included')}</h3>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                        {limitRows.map(([key, value]) => (
                            <div key={key} className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
                                <dt className="text-xs text-muted-foreground">
                                    {copy.quotaLabel(key)}
                                </dt>
                                <dd className="mt-1.5 text-base font-semibold">
                                    {copy.limit(value, locale)}
                                </dd>
                            </div>
                        ))}
                        <div className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
                            <dt className="text-xs text-muted-foreground">
                                {billingT('usage.concurrent')}
                            </dt>
                            <dd className="mt-1.5 text-base font-semibold">
                                {summary.concurrentGenerations}
                            </dd>
                        </div>
                    </dl>
                </div>
            ) : null}
        </section>
    );
}
