'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/admin/components/permission-gate';
import { RenderCancelDialog, RenderRetryDialog } from '@/features/admin/components/render-action-dialogs';
import { StatusBadge } from '@/features/admin/components/status-badge';
import { isCancellableRender } from '@/features/admin/services/admin-actions.service';
import type { AdminRenderRow } from '@/features/admin/services/renders.admin.service';
import type { AdminPageMeta } from '@/features/admin/services/quotas.admin.service';

/** Whether a job's quota unit went back to the user: only terminal failed/cancelled jobs. */
export function quotaReturned(row: Pick<AdminRenderRow, 'status' | 'quotaReserved'>): boolean {
    return (row.status === 'failed' || row.status === 'cancelled') && !row.quotaReserved;
}

/** Read-only render jobs table. The failure column shows the code, message and retryable flag. */
export function RendersTable({ rows, meta }: { rows: AdminRenderRow[]; meta: AdminPageMeta }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();
    const router = useRouter();
    const searchParams = useSearchParams();
    const [action, setAction] = useState<{ kind: 'retry' | 'cancel'; row: AdminRenderRow } | null>(null);

    const formatDate = (iso: string): string =>
        new Intl.DateTimeFormat(formatLocaleTag(locale), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(iso));

    const goTo = (page: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('page', String(page));
        void router.push(`?${params.toString()}`);
    };

    const columnLabels = {
        user: t('pages.renders.columns.user'),
        status: t('pages.renders.columns.status'),
        progress: t('pages.renders.columns.progress'),
        attempt: t('pages.renders.columns.attempt'),
        failure: t('pages.renders.columns.failure'),
        quota: t('pages.renders.columns.quota'),
        created: t('pages.renders.columns.created'),
    } as const;

    return (
        <section className="space-y-3">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {(Object.keys(columnLabels) as (keyof typeof columnLabels)[]).map((key) => (
                            <th key={key} className="py-2 pe-3 text-start">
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
                                {t('pages.renders.list.empty')}
                            </td>
                        </tr>
                    ) : (
                        rows.map((row) => (
                            <tr key={row.id} className="border-b align-top hover:bg-accent/40">
                                <td className="py-2 pe-3 font-mono text-xs">{row.userEmail || row.userId}</td>
                                <td className="py-2 pe-3">
                                    <StatusBadge status={row.status} />
                                </td>
                                <td className="py-2 pe-3 tabular-nums">
                                    {Math.round(row.progress.percent)}%
                                    {row.progress.stage ? (
                                        <span className="ms-1 text-xs text-muted-foreground">{row.progress.stage}</span>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3 tabular-nums">
                                    {t('pages.renders.list.attempt', { attempt: row.attempt, max: row.maxAttempts })}
                                </td>
                                <td className="max-w-xs py-2 pe-3">
                                    {row.error ? (
                                        <div className="space-y-0.5">
                                            <code className="font-mono text-xs">{row.error.code}</code>
                                            <span className="ms-2 text-xs text-muted-foreground">
                                                {row.error.retryable
                                                    ? t('pages.renders.stats.retryable')
                                                    : t('pages.renders.stats.notRetryable')}
                                            </span>
                                            {row.error.message ? (
                                                <p className="line-clamp-2 text-xs text-muted-foreground">{row.error.message}</p>
                                            ) : null}
                                        </div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3">
                                    {quotaReturned(row)
                                        ? t('pages.renders.list.quotaReturned')
                                        : row.quotaReserved
                                          ? t('pages.renders.list.quotaHeld')
                                          : null}
                                </td>
                                <td className="py-2 pe-3">{formatDate(row.createdAt)}</td>
                                <td className="py-2">
                                    <PermissionGate permission="renders.write">
                                        {row.status === 'failed' ? (
                                            <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'retry', row })}>
                                                {t('pages.actions.renderRetry.button')}
                                            </Button>
                                        ) : null}
                                        {isCancellableRender(row.status) ? (
                                            <Button size="sm" variant="outline" onClick={() => setAction({ kind: 'cancel', row })}>
                                                {t('pages.actions.renderCancel.button')}
                                            </Button>
                                        ) : null}
                                    </PermissionGate>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
            {meta.totalPages > 1 ? (
                <div className="flex items-center justify-between text-sm">
                    <Button size="sm" variant="outline" disabled={!meta.hasPrevPage} onClick={() => goTo(meta.page - 1)}>
                        {t('pages.renders.list.previous')}
                    </Button>
                    <span>{t('pages.renders.list.page', { page: meta.page, total: meta.totalPages })}</span>
                    <Button size="sm" variant="outline" disabled={!meta.hasNextPage} onClick={() => goTo(meta.page + 1)}>
                        {t('pages.renders.list.next')}
                    </Button>
                </div>
            ) : null}
            {action?.kind === 'retry' ? (
                <RenderRetryDialog open onClose={() => setAction(null)} row={action.row} />
            ) : null}
            {action?.kind === 'cancel' ? (
                <RenderCancelDialog open onClose={() => setAction(null)} row={action.row} />
            ) : null}
        </section>
    );
}
