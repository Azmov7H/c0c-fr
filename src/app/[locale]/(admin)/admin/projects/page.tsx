import { serverGetEnvelope } from '@/lib/server-api';
import { getTranslations } from '@/i18n/server';
import { PageHeader } from '@/components/shared/page-header';
import { ProjectsTable } from '@/features/admin/components/projects-table';
import {
    EMPTY_PROJECTS_PAGE,
    PROJECT_PLATFORMS,
    PROJECT_STATUSES,
    type AdminProjectsPage,
} from '@/features/admin/services/projects.admin.service';

/**
 * Projects (read only). Another sidebar route that answered 404. The backend
 * re-checks `projects.read`.
 */
export default async function ProjectsPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string; platform?: string; q?: string; page?: string }>;
}) {
    const { status, platform, q, page } = await searchParams;
    const safeStatus = (PROJECT_STATUSES as readonly string[]).includes(status ?? '')
        ? status
        : undefined;
    const safePlatform = (PROJECT_PLATFORMS as readonly string[]).includes(platform ?? '')
        ? platform
        : undefined;

    let result = EMPTY_PROJECTS_PAGE;
    try {
        result = await serverGetEnvelope<AdminProjectsPage>('/admin/projects', {
            status: safeStatus,
            platform: safePlatform,
            q: q || undefined,
            page: Number(page ?? 1) || 1,
            limit: 50,
        });
    } catch {
        result = EMPTY_PROJECTS_PAGE;
    }
    const t = await getTranslations('admin');
    return (
        <div className="space-y-4">
            <PageHeader
                title={t('pages.projects.title')}
                description={t('pages.projects.description')}
            />
            <ProjectsTable page={result} />
        </div>
    );
}
