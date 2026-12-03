'use client';

import { useTranslations } from 'next-intl';
import { Loader2, PackageCheck } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
    useProjectPreparation,
    useRetryPreparationResource,
    useStartPreparation,
} from '@/features/advertisements/hooks/use-advertisements';
import { usePreparationStream } from '@/features/advertisements/hooks/use-preparation-stream';
import { PreparationCostNotice } from '../preparation-cost-notice';
import type {
    PreparationResourceKind,
    PreparationResourceStatus,
} from '@/features/advertisements/types';
import { can } from '../../lib/permissions';
import type { ProjectRole } from '../../types';

/**
 * A2/A3/A6/A7 — the only preparation status surface. Every value here comes
 * from the backend-owned, project-scoped preparation document; the UI must not
 * re-derive readiness from fetched scripts, audio, media or SEO rows.
 */
export function ContentPreparationPanel({
    projectId,
    role,
    compact = false,
}: {
    projectId: string;
    role: ProjectRole;
    /** WP2: the overview shows one honest status line, not the resource table. */
    compact?: boolean;
}) {
    const t = useTranslations('advertisements');
    const preparation = useProjectPreparation(projectId);
    // While the run is live the page watches it: resources light up and assets
    // land as they are produced, instead of the user reloading to find out.
    usePreparationStream(
        projectId,
        preparation.data?.resources.some(
            (resource) => resource.status === 'queued' || resource.status === 'processing'
        ) === true
    );
    const retry = useRetryPreparationResource(projectId);
    const start = useStartPreparation(projectId);
    const mayEdit = can(role, 'edit');
    // #133: a package that was never explicitly started. Nothing has been
    // queued or charged yet; the only way forward is the Generate action.
    const neverStarted = (data?: { status: string; resources: { status: string }[] }) =>
        data !== undefined &&
        data.status === 'pending' &&
        data.resources.every((resource) => resource.status === 'pending');

    const startCta = mayEdit ? (
        <div className="flex flex-wrap items-center gap-3">
            <Button
                size="sm"
                disabled={start.isPending}
                onClick={() => start.mutate()}
            >
                {start.isPending ? <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" /> : null}
                {t('preparation.start')}
            </Button>
            <PreparationCostNotice />
        </div>
    ) : null;

    if (compact) {
        if (preparation.isLoading) {
            return (
                <div className="h-6 w-64 rounded" role="status" aria-label={t('preparation.loading')}>
                    <Skeleton className="h-6 w-64 rounded" />
                </div>
            );
        }
        if (preparation.isError) {
            return (
                <p className="flex flex-wrap items-center gap-2 text-xs text-destructive" role="status">
                    {t('preparation.loadFailed')}
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-8"
                        disabled={preparation.isFetching}
                        onClick={() => void preparation.refetch()}
                    >
                        {t('preparation.retryLoad')}
                    </Button>
                </p>
            );
        }
        if (!preparation.data) return null;
        if (neverStarted(preparation.data)) {
            return (
                <section
                    id="preparation"
                    aria-label={t('preparation.title')}
                    className="flex flex-wrap items-center gap-2 text-xs"
                >
                    <Badge variant="outline">{t('preparation.notStarted')}</Badge>
                    {startCta}
                </section>
            );
        }
        const failed = preparation.data.resources.some((r) => r.status === 'failed');
        const gated = preparation.data.resources.some((r) => r.errorCode === 'AI_VOICE_GATED');
        return (
            <section
                id="preparation"
                aria-label={t('preparation.title')}
                className="flex flex-wrap items-center gap-2 text-xs"
            >
                <Badge
                    variant={
                        preparation.data.contentPackageReady
                            ? 'success'
                            : failed
                              ? 'destructive'
                              : 'secondary'
                    }
                >
                    {preparation.data.contentPackageReady
                        ? t('preparation.ready')
                        : failed
                          ? t('preparation.failed')
                          : t('preparation.notReady')}
                </Badge>
                <span className="text-muted-foreground" aria-live="polite">
                    {t('preparation.progress', {
                        completed: preparation.data.progress.completed,
                        total: preparation.data.progress.total,
                        percent: preparation.data.progress.percent,
                    })}
                </span>
                {gated ? <Badge variant="outline">{t('preparation.gated')}</Badge> : null}
                {mayEdit
                    ? preparation.data.resources
                          .filter((r) => r.status === 'failed')
                          .map((r) => (
                              <Button
                                  key={r.kind}
                                  size="sm"
                                  variant="outline"
                                  className="h-8"
                                  disabled={retry.isPending}
                                  onClick={() => retry.mutate(r.kind)}
                              >
                                  {retry.isPending ? (
                                      <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                  ) : null}
                                  {t('preparation.retry')}
                                  {' · '}
                                  {t(`preparation.resourceLabel.${r.kind}`)}
                              </Button>
                          ))
                    : null}
            </section>
        );
    }

    if (preparation.isLoading) {
        return <Skeleton className="h-64 rounded-2xl" role="status" aria-label={t('preparation.loading')} />;
    }
    if (preparation.isError) {
        return (
            <Card id="preparation">
                <CardContent className="space-y-3 pt-6">
                    <Alert variant="destructive">
                        <AlertDescription>{t('preparation.loadFailed')}</AlertDescription>
                    </Alert>
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={preparation.isFetching}
                        onClick={() => void preparation.refetch()}
                    >
                        {t('preparation.retryLoad')}
                    </Button>
                </CardContent>
            </Card>
        );
    }
    if (!preparation.data) return null;

    if (neverStarted(preparation.data)) {
        return (
            <Card id="preparation">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <PackageCheck className="size-4" aria-hidden="true" />
                        {t('preparation.title')}
                        <Badge variant="outline">{t('preparation.notStarted')}</Badge>
                    </CardTitle>
                    <CardDescription>{t('preparation.description')}</CardDescription>
                </CardHeader>
                <CardContent>{startCta}</CardContent>
            </Card>
        );
    }

    const { contentPackageReady, progress, resources } = preparation.data;
    const hasFailed = resources.some((resource) => resource.status === 'failed');
    const statusLabels: Record<PreparationResourceStatus, string> = {
        pending: t('preparation.status.pending'),
        queued: t('preparation.status.queued'),
        processing: t('preparation.status.processing'),
        completed: t('preparation.status.completed'),
        failed: t('preparation.status.failed'),
        skipped: t('preparation.status.skipped'),
    };
    // The backend label is a canonical wire value; the visible name is localized.
    const resourceLabels: Record<PreparationResourceKind, string> = {
        script: t('preparation.resourceLabel.script'),
        voiceover: t('preparation.resourceLabel.voiceover'),
        music: t('preparation.resourceLabel.music'),
        images: t('preparation.resourceLabel.images'),
        sfx: t('preparation.resourceLabel.sfx'),
        seo: t('preparation.resourceLabel.seo'),
    };

    return (
        <Card id="preparation">
            <CardHeader className="flex-row items-start justify-between gap-3">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <PackageCheck className="size-4" aria-hidden="true" />
                        {t('preparation.title')}
                        <Badge
                            variant={
                                contentPackageReady ? 'default' : hasFailed ? 'destructive' : 'outline'
                            }
                        >
                            {contentPackageReady
                                ? t('preparation.ready')
                                : hasFailed
                                  ? t('preparation.failed')
                                  : t('preparation.notReady')}
                        </Badge>
                    </CardTitle>
                    <CardDescription>{t('preparation.description')}</CardDescription>
                </div>
                <span className="text-sm text-muted-foreground" aria-live="polite">
                    {t('preparation.progress', {
                        completed: progress.completed,
                        total: progress.total,
                        percent: progress.percent,
                    })}
                </span>
            </CardHeader>
            <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                    {t('preparation.context', {
                        status: statusLabels[preparation.data.status as PreparationResourceStatus] ??
                            preparation.data.status,
                        language: preparation.data.context.language,
                        direction: preparation.data.context.direction,
                    })}
                </p>
                <ul className="divide-y divide-border/60" aria-label={t('preparation.resourcesAria')}>
                    {resources.map((resource) => (
                        <li key={resource.kind} className="flex flex-wrap items-center gap-2 py-3">
                            <div className="min-w-0 flex-1">
                                <bdi className="block truncate text-sm font-medium">
                                    {resourceLabels[resource.kind] ?? resource.label}
                                </bdi>
                                <p className="text-xs text-muted-foreground">
                                    {statusLabels[resource.status]}
                                    {resource.errorMessage ? ` · ${resource.errorMessage}` : ''}
                                </p>
                            </div>
                            {resource.status === 'failed' && mayEdit ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={retry.isPending}
                                    onClick={() => retry.mutate(resource.kind)}
                                >
                                    {retry.isPending ? (
                                        <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                    ) : null}
                                    {t('preparation.retry')}
                                </Button>
                            ) : null}
                            {resource.errorCode === 'AI_VOICE_GATED' ? (
                                <Badge variant="secondary">{t('preparation.gated')}</Badge>
                            ) : null}
                        </li>
                    ))}
                </ul>
                {preparation.data.lastError ? (
                    <p className="text-xs text-destructive" role="status">
                        {t('preparation.lastError', { message: preparation.data.lastError })}
                    </p>
                ) : null}
            </CardContent>
        </Card>
    );
}
