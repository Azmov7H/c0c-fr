'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type {
    AdminProjectRow,
    AdminProjectsPage,
} from '@/features/admin/services/projects.admin.service';

/**
 * Read-only project list. The owner's email is shown in full: this screen exists
 * for support, and a masked address cannot be matched to a ticket.
 */
export function ProjectsTable({ page }: { page: AdminProjectsPage }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();
    const router = useRouter();
    const searchParams = useSearchParams();

    const formatDate = (iso: string): string =>
        new Intl.DateTimeFormat(formatLocaleTag(locale), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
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
                        <th className="py-2 pe-3 text-start">{t('pages.projects.columns.project')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.projects.columns.owner')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.projects.columns.platform')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.projects.columns.status')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.projects.columns.assets')}</th>
                        <th className="py-2 text-start">{t('pages.projects.columns.created')}</th>
                    </tr>
                </thead>
                <tbody>
                    {page.data.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="py-6 text-center text-muted-foreground">
                                {t('pages.projects.empty')}
                            </td>
                        </tr>
                    ) : (
                        page.data.map((row: AdminProjectRow) => (
                            <tr key={row.id} className="border-b align-top">
                                <td className="py-2 pe-3">
                                    <div className="font-medium">{row.title || row.id}</div>
                                    {row.title ? (
                                        <div className="text-xs text-muted-foreground">{row.id}</div>
                                    ) : null}
                                    {row.isDeleted ? (
                                        <div className="text-xs text-destructive">
                                            {t('pages.projects.deleted')}
                                        </div>
                                    ) : null}
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    {row.owner ? (
                                        row.owner.email
                                    ) : (
                                        <span className="text-muted-foreground">
                                            {t('pages.projects.unknownOwner')}
                                        </span>
                                    )}
                                </td>
                                <td className="py-2 pe-3 text-xs">{row.platform}</td>
                                <td className="py-2 pe-3">
                                    <StatusBadge status={row.status} />
                                </td>
                                <td className="py-2 pe-3 text-xs text-muted-foreground">
                                    {t('pages.projects.counts', {
                                        assets: row.counts.assets,
                                        scripts: row.counts.scripts,
                                        audio: row.counts.audio,
                                        thumbnails: row.counts.thumbnails,
                                    })}
                                </td>
                                <td className="py-2 text-xs text-muted-foreground">
                                    {formatDate(row.createdAt)}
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
                        {t('pages.projects.previous')}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {t('pages.projects.pageOf', {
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
                        {t('pages.projects.next')}
                    </Button>
                </div>
            ) : null}
        </section>
    );
}
