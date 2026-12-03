'use client';

import { useTranslations } from 'next-intl';

import { StatusBadge } from '@/features/admin/components/status-badge';
import type { AdminRenderStats } from '@/features/admin/services/renders.admin.service';

/** Last-24h counts by status, and the failure reasons grouped by error code. */
export function RendersStatsPanel({ stats }: { stats: AdminRenderStats }) {
    const t = useTranslations('admin');
    return (
        <section className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-lg border p-4">
                <h2 className="text-sm font-semibold">{t('pages.renders.stats.title')}</h2>
                <p className="text-2xl font-semibold tabular-nums">
                    {stats.total} <span className="text-sm font-normal text-muted-foreground">{t('pages.renders.stats.total')}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                    {Object.entries(stats.byStatus).map(([status, count]) => (
                        <span key={status} className="flex items-center gap-1 text-sm">
                            <StatusBadge status={status} />
                            <span className="tabular-nums">{count}</span>
                        </span>
                    ))}
                </div>
            </div>
            <div className="space-y-2 rounded-lg border p-4">
                <h2 className="text-sm font-semibold">{t('pages.renders.stats.failuresTitle')}</h2>
                {stats.failuresByCode.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('pages.renders.stats.noFailures')}</p>
                ) : (
                    <ul className="space-y-2">
                        {stats.failuresByCode.map((failure) => (
                            <li key={`${failure.code}-${failure.retryable}`} className="text-sm">
                                <div className="flex flex-wrap items-center gap-2">
                                    <code className="font-mono text-xs">{failure.code}</code>
                                    <span className="tabular-nums">{t('pages.renders.stats.count', { count: failure.count })}</span>
                                    <span className="text-xs text-muted-foreground">
                                        {failure.retryable
                                            ? t('pages.renders.stats.retryable')
                                            : t('pages.renders.stats.notRetryable')}
                                    </span>
                                </div>
                                {failure.sampleMessage ? (
                                    <p className="line-clamp-2 text-xs text-muted-foreground">{failure.sampleMessage}</p>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </section>
    );
}
