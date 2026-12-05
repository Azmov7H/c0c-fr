import { serverGetEnvelope } from '@/lib/server-api';
import { getTranslations } from '@/i18n/server';
import { PageHeader } from '@/components/shared/page-header';
import { PreparationsTable } from '@/features/admin/components/preparations-table';
import {
    EMPTY_PREPARATIONS_PAGE,
    PREPARATION_KINDS,
    PREPARATION_STATUSES,
    type AdminPreparationsPage,
} from '@/features/admin/services/preparations.admin.service';

/**
 * Preparation runs (read only): which project's asset preparation stalled or
 * failed, which resource, how many attempts, and the error it left. The backend
 * re-checks `projects.read`, so a missing permission renders empty rather than an
 * error.
 */
export default async function PreparationsPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string; kind?: string; failed?: string; page?: string }>;
}) {
    const { status, kind, failed, page } = await searchParams;
    const safeStatus = (PREPARATION_STATUSES as readonly string[]).includes(status ?? '')
        ? status
        : undefined;
    const safeKind = (PREPARATION_KINDS as readonly string[]).includes(kind ?? '') ? kind : undefined;

    let result = EMPTY_PREPARATIONS_PAGE;
    try {
        result = await serverGetEnvelope<AdminPreparationsPage>('/admin/preparations', {
            status: safeStatus,
            kind: safeKind,
            failed: failed === 'true' ? 'true' : undefined,
            page: Number(page ?? 1) || 1,
            limit: 50,
        });
    } catch {
        result = EMPTY_PREPARATIONS_PAGE;
    }
    const t = await getTranslations('admin');
    return (
        <div className="space-y-4">
            <PageHeader
                title={t('pages.preparations.title')}
                description={t('pages.preparations.description')}
            />
            <PreparationsTable page={result} />
        </div>
    );
}
