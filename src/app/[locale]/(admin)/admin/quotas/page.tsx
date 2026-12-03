import { serverGetEnvelope } from '@/lib/server-api';
import { getTranslations } from '@/i18n/server';
import { PageHeader } from '@/components/shared/page-header';
import { QuotasFilterBar } from '@/features/admin/components/quotas-filter-bar';
import { QuotasTable } from '@/features/admin/components/quotas-table';
import type { AdminQuotasPage } from '@/features/admin/services/quotas.admin.service';

const EMPTY: AdminQuotasPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};

/**
 * Quotas (read only): who used what. Server-fetched; the backend re-checks `quotas.read`,
 * so a missing permission renders the empty list rather than an error (spec §5.2).
 */
export default async function QuotasPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; feature?: string; month?: string; exhausted?: string; page?: string }>;
}) {
    const { q, feature, month, exhausted, page } = await searchParams;
    let result = EMPTY;
    try {
        result = await serverGetEnvelope<AdminQuotasPage>('/admin/quotas', {
            q: q || undefined,
            feature: feature || undefined,
            month: month || undefined,
            exhausted: exhausted === 'true' ? 'true' : undefined,
            page: Number(page ?? 1) || 1,
            limit: 50,
            sortBy: 'updatedAt',
        });
    } catch {
        result = EMPTY;
    }
    const t = await getTranslations('admin');
    return (
        <div className="space-y-4">
            <PageHeader title={t('pages.quotas.title')} description={t('pages.quotas.description')} />
            <QuotasFilterBar />
            <QuotasTable rows={result.data} meta={result.meta} />
        </div>
    );
}
