'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type {
    AdminAiOperationRow,
    AdminAiOperationsPage,
} from '@/features/admin/services/ai-operations.admin.service';

/**
 * Read-only AI operations table. The error code sits under the status so a
 * failed row explains itself without opening anything, and credits show what was
 * estimated against what was actually settled.
 */
export function AiOperationsTable({ page }: { page: AdminAiOperationsPage }) {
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
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.when')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.operation')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.status')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.provider')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.latency')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.aiOperations.columns.credits')}</th>
                        <th className="py-2 text-start">{t('pages.aiOperations.columns.tokens')}</th>
                    </tr>
                </thead>
                <tbody>
                    {page.data.length === 0 ? (
                        <tr>
                            <td colSpan={7} className="py-6 text-center text-muted-foreground">
                                {t('pages.aiOperations.empty')}
                            </td>
                        </tr>
                    ) : (
                        page.data.map((row: AdminAiOperationRow) => (
                            <tr key={`${row.source}-${row.id}`} className="border-b align-top">
                                <td className="py-2 pe-3 text-xs text-muted-foreground">
                                    {formatDate(row.createdAt)}
                                </td>
                                <td className="py-2 pe-3">
                                    <div className="font-medium">{row.operation}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {row.source}
                                        {row.projectId ? ` · ${row.projectId}` : ''}
                                    </div>
                                </td>
                                <td className="py-2 pe-3">
                                    <StatusBadge status={row.status} />
                                    {row.errorCode ? (
                                        <div className="text-xs text-destructive">
                                            {row.errorCode}
                                            {row.errorMessage ? `: ${row.errorMessage}` : ''}
                                        </div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    <div>{row.provider}</div>
                                    {row.model ? (
                                        <div className="text-muted-foreground">{row.model}</div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    {row.latencyMs === null ? '-' : `${row.latencyMs}ms`}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    {row.settledCredits ?? row.estimatedCredits ?? '-'}
                                </td>
                                <td className="py-2 text-xs text-muted-foreground">
                                    {row.totalTokens === null
                                        ? '-'
                                        : `${row.totalTokens} (${row.inputTokens ?? 0}/${row.outputTokens ?? 0})`}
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
                        {t('pages.aiOperations.previous')}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {t('pages.aiOperations.pageOf', {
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
                        {t('pages.aiOperations.next')}
                    </Button>
                </div>
            ) : null}
        </section>
    );
}
