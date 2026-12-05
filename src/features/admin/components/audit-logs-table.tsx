'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type {
    AdminAuditRow,
    AdminAuditLogsPage,
} from '@/features/admin/services/audit-logs.admin.service';

/**
 * Read-only audit table: when, what, who, on what, and why. The request id sits
 * under the action so a row can be traced to its server logs without leaving the
 * page, and the reason is shown rather than truncated away, because it is the
 * part that explains a privileged write.
 */
export function AuditLogsTable({ page }: { page: AdminAuditLogsPage }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();
    const router = useRouter();
    const searchParams = useSearchParams();

    const formatDate = (iso: string): string =>
        new Intl.DateTimeFormat(formatLocaleTag(locale), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(iso));

    const goTo = (next: number) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('page', String(next));
        void router.push(`?${params.toString()}`);
    };

    return (
        <section className="space-y-3">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th className="py-2 pe-3 text-start">{t('pages.auditLogs.columns.when')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.auditLogs.columns.action')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.auditLogs.columns.actor')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.auditLogs.columns.target')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.auditLogs.columns.outcome')}</th>
                        <th className="py-2 text-start">{t('pages.auditLogs.columns.reason')}</th>
                    </tr>
                </thead>
                <tbody>
                    {page.data.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="py-6 text-center text-muted-foreground">
                                {t('pages.auditLogs.empty')}
                            </td>
                        </tr>
                    ) : (
                        page.data.map((row: AdminAuditRow) => (
                            <tr key={row.id} className="border-b align-top">
                                <td className="py-2 pe-3 text-xs text-muted-foreground">
                                    {formatDate(row.createdAt)}
                                </td>
                                <td className="py-2 pe-3">
                                    <div className="font-medium">{row.action}</div>
                                    {row.requestId ? (
                                        <div className="text-xs text-muted-foreground">
                                            {row.requestId}
                                        </div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    {row.actor ? (
                                        <>
                                            <div>{row.actor.email}</div>
                                            <div className="text-muted-foreground">{row.actor.role}</div>
                                        </>
                                    ) : (
                                        <span className="text-muted-foreground">
                                            {t('pages.auditLogs.unknownActor')}
                                        </span>
                                    )}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    <div>{row.targetId ?? row.projectId ?? '-'}</div>
                                    {row.targetId && row.projectId ? (
                                        <div className="text-muted-foreground">{row.projectId}</div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3">
                                    <StatusBadge status={row.outcome ?? 'success'} />
                                </td>
                                <td className="py-2 text-xs">
                                    {row.reason ? (
                                        <span>{row.reason}</span>
                                    ) : (
                                        <span className="text-muted-foreground">
                                            {t('pages.auditLogs.noReason')}
                                        </span>
                                    )}
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
            {page.meta.totalPages > 1 ? (
                <div className="flex items-center justify-end gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!page.meta.hasPrevPage}
                        onClick={() => goTo(page.meta.page - 1)}
                    >
                        {t('pages.auditLogs.previous')}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {t('pages.auditLogs.pageOf', {
                            page: page.meta.page,
                            totalPages: page.meta.totalPages,
                        })}
                    </span>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!page.meta.hasNextPage}
                        onClick={() => goTo(page.meta.page + 1)}
                    >
                        {t('pages.auditLogs.next')}
                    </Button>
                </div>
            ) : null}
        </section>
    );
}
