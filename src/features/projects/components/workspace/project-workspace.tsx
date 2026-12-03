'use client';

import { useEffect } from 'react';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/auth-store';
import { useBreadcrumbStore } from '@/store/breadcrumb-store';
import { ApiError, toApiError } from '@/lib/api-error';
import { joinProjectRoom, leaveProjectRoom } from '@/lib/socket-registry';

import { useProject } from '../../hooks/use-projects';
import { useProjectMembers } from '../../hooks/use-collaboration';
import type { ProjectRole } from '../../types';
import { WorkflowStepper } from './workflow-stepper';
import { WorkspaceHeader } from './workspace-header';
import { WorkspaceNotFound } from './workspace-not-found';
import { WorkspaceSkeleton } from './workspace-skeleton';
import { resolveWorkspaceTab, WorkspaceTabs, type WorkspaceTab } from './workspace-tabs';

const isMissingProject = (error: unknown): boolean =>
    error instanceof ApiError &&
    (error.status === 404 || (error.status === 400 && error.code === 'INVALID_ID'));

export function ProjectWorkspace() {
    const t = useTranslations('workspace');
    const params = useParams<{ id: string }>();
    const projectId = params?.id ?? '';
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const router = useRouter();
    const currentUserId = useAuthStore((state) => state.user?.id ?? '');
    const setBreadcrumb = useBreadcrumbStore((state) => state.setProject);
    const clearBreadcrumb = useBreadcrumbStore((state) => state.clearProject);

    const project = useProject(projectId);
    const members = useProjectMembers(projectId);

    const requestedTab = searchParams.get('tab');
    const tab: WorkspaceTab = resolveWorkspaceTab(requestedTab);

    useEffect(() => {
        // The removed Video tab used to own the workspace's generated
        // composition. Rewrite old links to the review destination while
        // preserving project context and any stage parameter.
        if (requestedTab !== 'video') return;
        const query = new URLSearchParams(searchParams.toString());
        query.set('tab', 'preview');
        router.replace(`${pathname}?${query.toString()}`, { scroll: false });
    }, [pathname, requestedTab, router, searchParams]);

    useEffect(() => {
        if (project.data) setBreadcrumb(projectId, project.data.title);
        return () => clearBreadcrumb(projectId);
    }, [project.data, projectId, setBreadcrumb, clearBreadcrumb]);

    useEffect(() => {
        if (!projectId) return;
        joinProjectRoom(projectId);
        return () => leaveProjectRoom(projectId);
    }, [projectId]);

    const changeTab = (next: WorkspaceTab) => {
        const query = new URLSearchParams(searchParams.toString());
        if (next === 'assets') query.delete('tab');
        else query.set('tab', next);
        const suffix = query.toString();
        router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
    };

    if (project.isLoading || (project.data && members.isLoading)) {
        return <WorkspaceSkeleton />;
    }

    if (project.isError) {
        if (isMissingProject(project.error)) return <WorkspaceNotFound />;
        return (
            <Alert variant="destructive">
                <AlertTitle>{t('shell.loadErrorTitle')}</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center gap-3">
                    {toApiError(project.error, t('shell.loadErrorFallback')).message}
                    <Button variant="outline" className="h-11" onClick={() => project.refetch()}>
                        {t('shell.retry')}
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }

    if (!project.data) return <WorkspaceNotFound />;

    const data = members.data;
    const role: ProjectRole =
        data?.owner.userId === currentUserId
            ? 'owner'
            : data?.members.find((member) => member.userId === currentUserId)?.role ?? 'viewer';

    return (
        <div className="space-y-4">
            <WorkspaceHeader project={project.data} role={role} />
            {/* P11.2: the guided production path — a slim strip of its own,
                outside the header card, so the tabs reach the fold. */}
            <WorkflowStepper projectId={projectId} />
            <WorkspaceTabs
                projectId={projectId}
                role={role}
                tab={tab}
                onTabChange={changeTab}
            />
        </div>
    );
}
