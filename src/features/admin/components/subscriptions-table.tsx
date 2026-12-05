'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type {
    AdminSubscriptionRow,
    AdminSubscriptionsPage,
} from '@/features/admin/services/subscriptions.admin.service';

/**
 * Read-only subscriptions table. "Cancels at period end" is called out next to
 * the period it ends on, because that pair is the question support actually gets.
 */
export function SubscriptionsTable({ page }: { page: AdminSubscriptionsPage }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();
    const router = useRouter();
    const searchParams = useSearchParams();

    const formatDate = (iso: string | null): string =>
        iso
            ? new Intl.DateTimeFormat(formatLocaleTag(locale), {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
              }).format(new Date(iso))
            : '-';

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
                        <th className="py-2 pe-3 text-start">{t('pages.subscriptions.columns.account')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.subscriptions.columns.plan')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.subscriptions.columns.status')}</th>
                        <th className="py-2 pe-3 text-start">{t('pages.subscriptions.columns.periodEnd')}</th>
                        <th className="py-2 text-start">{t('pages.subscriptions.columns.billing')}</th>
                    </tr>
                </thead>
                <tbody>
                    {page.data.length === 0 ? (
                        <tr>
                            <td colSpan={5} className="py-6 text-center text-muted-foreground">
                                {t('pages.subscriptions.empty')}
                            </td>
                        </tr>
                    ) : (
                        page.data.map((row: AdminSubscriptionRow) => (
                            <tr key={row.id} className="border-b align-top">
                                <td className="py-2 pe-3">
                                    <div>{row.userEmail}</div>
                                    <div className="text-xs text-muted-foreground">{row.userId}</div>
                                </td>
                                <td className="py-2 pe-3">{row.plan}</td>
                                <td className="py-2 pe-3">
                                    <StatusBadge status={row.status} />
                                </td>
                                <td className="py-2 pe-3 text-xs">
                                    {formatDate(row.currentPeriodEnd)}
                                    {row.cancelAtPeriodEnd ? (
                                        <div className="text-xs text-muted-foreground">
                                            {t('pages.subscriptions.cancelsAtPeriodEnd')}
                                        </div>
                                    ) : null}
                                </td>
                                <td className="py-2 text-xs text-muted-foreground">
                                    {row.managedByStripe
                                        ? t('pages.subscriptions.managedByStripe')
                                        : t('pages.subscriptions.notManagedByStripe')}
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
                        {t('pages.subscriptions.previous')}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                        {t('pages.subscriptions.pageOf', {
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
                        {t('pages.subscriptions.next')}
                    </Button>
                </div>
            ) : null}
        </section>
    );
}
