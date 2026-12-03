import { serverGet, serverGetEnvelope } from '@/lib/server-api';
import { getTranslations } from '@/i18n/server';
import { PageHeader } from '@/components/shared/page-header';
import { RendersFilterBar } from '@/features/admin/components/renders-filter-bar';
import { RendersStatsPanel } from '@/features/admin/components/renders-stats-panel';
import { RendersTable } from '@/features/admin/components/renders-table';
import {
    RENDER_STATUSES,
    type AdminRenderStats,
    type AdminRendersPage,
} from '@/features/admin/services/renders.admin.service';

const EMPTY: AdminRendersPage = {
    data: [],
    meta: { page: 1, limit: 50, total: 0, totalPages: 0, hasNextPage: false, hasPrevPage: false },
};

/**
 * Renders (read only): job list plus a failure reason panel. The backend re-checks
 * `renders.read`, so a missing permission renders empty rather than an error.
 */
export default async function RendersPage({
    searchParams,
}: {
    searchParams: Promise<{ q?: string; status?: string; errorCode?: string; page?: string }>;
}) {
    const { q, status, errorCode, page } = await searchParams;
    const safeStatus = (RENDER_STATUSES as readonly string[]).includes(status ?? '') ? status : undefined;
    let result = EMPTY;
    let stats: AdminRenderStats | null = null;
    try {
        [result, stats] = await Promise.all([
            serverGetEnvelope<AdminRendersPage>('/admin/renders', {
                q: q || undefined,
                status: safeStatus,
                errorCode: errorCode || undefined,
                page: Number(page ?? 1) || 1,
                limit: 50,
            }),
            serverGet<AdminRenderStats>('/admin/renders/stats', { hours: 24 }),
        ]);
    } catch {
        result = EMPTY;
        stats = null;
    }
    const t = await getTranslations('admin');
    return (
        <div className="space-y-4">
            <PageHeader title={t('pages.renders.title')} description={t('pages.renders.description')} />
            {stats ? <RendersStatsPanel stats={stats} /> : null}
            <RendersFilterBar />
            <RendersTable rows={result.data} meta={result.meta} />
        </div>
    );
}
