'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/admin/components/permission-gate';
import { QuotaAdjustDialog, QuotaResetDialog } from '@/features/admin/components/quota-action-dialogs';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type { AdminPageMeta, AdminQuotaRow } from '@/features/admin/services/quotas.admin.service';

/** Share of the limit already used, 0 to 100. A zero limit reads as full. */
export function quotaPercent(used: number, limit: number): number {
    if (limit <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round((used / limit) * 100)));
}

/** Read-only quotas table with a usage bar and page controls. */
export function QuotasTable({ rows, meta }: { rows: AdminQuotaRow[]; meta: AdminPageMeta }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [action, setAction] = useState<{ kind: 'reset' | 'adjust'; row: AdminQuotaRow } | null>(null);

    const formatDate = (iso: string): string =>
        new Intl.DateTimeFormat(formatLocaleTag(locale), { year: 'numeric', month: 'short', day: 'numeric' }).format(
            new Date(iso),
        );

    const goTo = (page: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('page', String(page));
        void router.push(`?${params.toString()}`);
    };

    const columnLabels: Record<string, string> = {
        user: t('pages.quotas.columns.user'),
        plan: t('pages.quotas.columns.plan'),
        feature: t('pages.quotas.columns.feature'),
        month: t('pages.quotas.columns.month'),
        usage: t('pages.quotas.columns.usage'),
        remaining: t('pages.quotas.columns.remaining'),
        resetAt: t('pages.quotas.columns.resetAt'),
    };

    return (
        <section className="space-y-3">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {(['user', 'plan', 'feature', 'month', 'usage', 'remaining', 'resetAt'] as const).map((key) => (
                            <th key={key} className="py-2 pe-3">
                                {columnLabels[key]}
                            </th>
                        ))}
                        <th className="py-2" />
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 ? (
                        <tr>
                            <td colSpan={8} className="py-8 text-center text-muted-foreground">
                                {t('pages.quotas.list.empty')}
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => {
                            const percent = quotaPercent(row.used, row.limit);
                            return (
                                <tr key={`${row.userId}-${row.month}-${row.feature}`} className="border-b hover:bg-accent/40">
                                    <td className="py-2 pe-3 font-mono text-xs">{row.userEmail || row.userId}</td>
                                    <td className="py-2 pe-3 capitalize">{row.plan}</td>
                                    <td className="py-2 pe-3 font-mono text-xs">{row.feature}</td>
                                    <td className="py-2 pe-3">{row.month}</td>
                                    <td className="py-2 pe-3">
                                        <div className="flex items-center gap-2">
                                            <div
                                                className="h-2 w-24 overflow-hidden rounded bg-muted"
                                                role="progressbar"
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-valuenow={percent}
                                            >
                                                <div
                                                    className={row.exhausted ? 'h-full bg-destructive' : 'h-full bg-primary'}
                                                    style={{ width: `${percent}%` }}
                                                />
                                            </div>
                                            <span className="tabular-nums">
                                                {row.used} / {row.limit}
                                            </span>
                                            {row.exhausted ? (
                                                <StatusBadge status="failed" label={t('pages.quotas.list.exhausted')} />
                                            ) : null}
                                        </div>
                                    </td>
                                    <td className="py-2 pe-3 tabular-nums">{row.remaining}</td>
                                    <td className="py-2 pe-3">{formatDate(row.resetAt)}</td>
                                    <td className="py-2">
                                        <PermissionGate permission="quotas.write">
                                            <div className="flex gap-1">
                                                <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'reset', row })}>
                                                    {t('pages.actions.quotaReset.button')}
                                                </Button>
                                                <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'adjust', row })}>
                                                    {t('pages.actions.quotaAdjust.button')}
                                                </Button>
                                            </div>
                                        </PermissionGate>
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
            {meta.totalPages > 1 ? (
                <div className="flex items-center justify-between text-sm">
                    <Button size="sm" variant="outline" disabled={!meta.hasPrevPage} onClick={() => goTo(meta.page - 1)}>
                        {t('pages.quotas.list.previous')}
                    </Button>
                    <span>{t('pages.quotas.list.page', { page: meta.page, total: meta.totalPages })}</span>
                    <Button size="sm" variant="outline" disabled={!meta.hasNextPage} onClick={() => goTo(meta.page + 1)}>
                        {t('pages.quotas.list.next')}
                    </Button>
                </div>
            ) : null}
            {action?.kind === 'reset' ? (
                <QuotaResetDialog open onClose={() => setAction(null)} row={action.row} />
            ) : null}
            {action?.kind === 'adjust' ? (
                <QuotaAdjustDialog open onClose={() => setAction(null)} row={action.row} />
            ) : null}
        </section>
    );
}
