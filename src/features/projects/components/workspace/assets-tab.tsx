'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    FileText,
    Image as ImageIcon,
    Loader2,
    Music,
    PackageOpen,
    Sparkles,
    Waypoints,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useProjectVideo } from '@/features/advertisements/hooks/use-advertisements';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { useProjectMedia } from '@/features/media/hooks/use-media';
import { useGenerateScript, useProjectScripts } from '@/features/scripts/hooks/use-scripts';
import { SCENE_TRANSITION_LABELS } from '@/features/scripts/lib/transition-labels';
import type { SceneTransition } from '@/features/scripts/types';
import { useProjectThumbnails } from '@/features/thumbnails/hooks/use-thumbnails';
import type { Thumbnail } from '@/features/thumbnails/types';
import { UpgradePrompt } from '@/features/billing/components/upgrade-prompt';
import { GenerationIndicator } from '@/features/billing/components/generation-indicator';
import { useBillingSummary } from '@/features/billing/hooks/use-billing';
import { quotaFor, usageFor } from '@/features/billing/lib/entitlements';
import { isCreditError, isQuotaError } from '@/features/billing/lib/generation-error';
import { toApiError } from '@/lib/api-error';

import { can } from '../../lib/permissions';
import { assetStatusLabel } from '../../lib/workspace-labels';
import type { ProjectRole } from '../../types';

// The readiness summary stays server-owned but does not belong in the first
// paint: it has its own polling and retry machinery.
const ContentPreparationPanel = dynamic(
    () => import('./content-preparation-panel').then((m) => m.ContentPreparationPanel),
    { ssr: false, loading: () => <Skeleton className="h-6 w-64 rounded" /> }
);

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

/** The stored thumbnail may be a concept row with no picture at all. */
function thumbnailUrlOf(thumbnail: Thumbnail | undefined): string | undefined {
    if (!thumbnail) return undefined;
    const cloudinary = thumbnail.metadata?.cloudinary;
    if (
        cloudinary &&
        typeof cloudinary === 'object' &&
        'secureUrl' in cloudinary &&
        typeof cloudinary.secureUrl === 'string'
    ) {
        return cloudinary.secureUrl;
    }
    return thumbnail.imageUrl;
}

function OverviewCard({
    id,
    title,
    icon: Icon,
    action,
    children,
}: {
    id: string;
    title: string;
    icon: typeof FileText;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-labelledby={`${id}-heading`}
            className="flex min-w-0 flex-col gap-2 rounded-lg border border-border/60 p-3"
        >
            <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 id={`${id}-heading`} className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    {title}
                </h3>
                {action}
            </div>
            <div className="min-w-0 space-y-2 text-sm">{children}</div>
        </section>
    );
}

function destinationLink(projectId: string, tab: string, anchor: string, stage?: string) {
    const query = new URLSearchParams();
    query.set('tab', tab);
    if (stage) query.set('stage', stage);
    return `/projects/${projectId}?${query.toString()}#${anchor}`;
}

/**
 * WP2 — a compact, read-through overview. Every card is a doorway into the
 * destination that owns the work; no editor, generator, player or full export
 * panel is mounted here. All counts and statuses come from cached server rows.
 */
export function AssetsTab({ projectId, role }: { projectId: string; role: ProjectRole }) {
    const t = useTranslations('workspace');
    const mayEdit = can(role, 'edit');
    const [quotaError, setQuotaError] = useState<string | null>(null);
    const [creditError, setCreditError] = useState<string | null>(null);
    const billing = useBillingSummary();
    const aiUsage = usageFor(billing.data, 'ai.generation');
    const aiLimit = aiUsage?.limit ?? quotaFor(billing.data, 'ai.generation');

    const scripts = useProjectScripts(projectId);
    const thumbnails = useProjectThumbnails(projectId);
    const audio = useProjectAudio(projectId);
    const media = useProjectMedia(projectId);
    const video = useProjectVideo(projectId);
    const generateScript = useGenerateScript();

    const onGenerationError = (error: unknown) => {
        const apiError = toApiError(error, '');
        if (isCreditError(error)) {
            setQuotaError(null);
            setCreditError(apiError.message);
            return;
        }
        if (isQuotaError(error)) {
            setQuotaError(toApiError(error, t('assets.quotaFallback')).message);
            setCreditError(null);
            return;
        }
        setQuotaError(null);
        setCreditError(null);
    };

    if (
        scripts.isLoading ||
        thumbnails.isLoading ||
        audio.isLoading ||
        media.isLoading ||
        video.isLoading
    ) {
        return (
            <div
                className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                role="status"
                aria-label={t('assets.loading')}
            >
                {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-24 rounded-lg" />
                ))}
            </div>
        );
    }

    const script = [...(scripts.data ?? [])]
        .filter((row) => !row.isDeleted)
        .sort(byNewest)[0];
    const thumbnailRows = (thumbnails.data ?? []).filter((row) => !row.isDeleted);
    const thumbnail = [...thumbnailRows].sort(byNewest)[0];
    const thumbnailUrl = thumbnailUrlOf(thumbnail);
    // Scene images are what the composition actually uses. Counting media by a numeric
    // metadata.slot missed every photo the generation and preparation paths store (they carry
    // Unsplash metadata with no slot), so the overview reported "no scene images" on a project
    // whose composition had one per scene.
    const sceneImages = video.data?.detail?.images ?? [];
    const galleryImages = (media.data?.data ?? []).filter(
        (item) =>
            item.category === 'image' &&
            item.metadata &&
            typeof (item.metadata as { slot?: unknown }).slot === 'number'
    );
    const images =
        sceneImages.length > 0
            ? sceneImages.map((image) => ({ id: image.id, url: image.url, alt: image.alt }))
            : galleryImages.map((item) => ({
                  id: item._id,
                  url: item.fileUrl ?? '',
                  alt: item.title ?? '',
              }));
    const audioRows = (audio.data ?? []).filter((row) => !row.isDeleted);
    const audioRow = [...audioRows].sort(byNewest)[0];

    const directions = (script?.sections ?? []).filter((section) => section.visualDirection?.trim());
    const transitions = (script?.sections ?? []).filter(
        (section): section is typeof section & { transition: SceneTransition } =>
            Boolean(section.transition) && section.transition !== 'none'
    );
    const excerpt = script?.sections.find((section) => section.content.trim())?.content ?? '';

    return (
        <div className="space-y-4">
            {/* The single backend-owned readiness summary, condensed. */}
            <ContentPreparationPanel projectId={projectId} role={role} compact />

            <div className="flex flex-wrap items-center gap-2">
                <Link
                    href={destinationLink(projectId, 'preview', 'export', 'export')}
                    aria-label={t('export.aria')}
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <PackageOpen className="size-3.5" aria-hidden="true" />
                    {t('export.export')}
                </Link>
            </div>

            {quotaError && (
                <UpgradePrompt
                    title={t('assets.quotaTitle')}
                    description={quotaError}
                    ctaLabel={t('assets.quotaCta')}
                    feature="ai.generation"
                    used={aiUsage?.used}
                    limit={aiLimit}
                    resetAt={aiUsage?.resetAt}
                    className="items-start text-start"
                />
            )}
            {creditError && (
                <UpgradePrompt
                    title={t('assets.creditTitle')}
                    description={creditError}
                    ctaLabel={t('assets.creditCta')}
                    feature="ai.generation"
                    className="items-start text-start"
                />
            )}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                <OverviewCard
                    id="asset-thumbnail"
                    title={t('assets.overview.thumbnail.title')}
                    icon={ImageIcon}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'media', 'thumbnail')}
                        >
                            {t('assets.overview.thumbnail.open')}
                        </Link>
                    }
                >
                    {thumbnail ? (
                        <>
                            {thumbnailUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                    src={thumbnailUrl}
                                    alt={t('preview.thumbnailAlt')}
                                    className="aspect-video w-full rounded-md object-cover"
                                />
                            ) : null}
                            <Badge variant="outline">
                                {assetStatusLabel(t, thumbnail.status)}
                            </Badge>
                            <p className="text-xs text-muted-foreground">
                                {t('assets.overview.thumbnail.alternatives', {
                                    count: Math.max(0, thumbnailRows.length - 1),
                                })}
                            </p>
                        </>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('assets.overview.thumbnail.empty')}
                        </p>
                    )}
                </OverviewCard>

                <OverviewCard
                    id="asset-images"
                    title={t('assets.overview.images.title')}
                    icon={ImageIcon}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'media', 'gallery')}
                        >
                            {t('assets.overview.images.open')}
                        </Link>
                    }
                >
                    <p className="text-xs text-muted-foreground">
                        {t('assets.overview.images.count', { count: images.length })}
                    </p>
                    {images.length > 0 ? (
                        <ul className="flex gap-2 overflow-x-auto">
                            {images.slice(0, 3).map((image) => (
                                <li key={image.id} className="shrink-0">
                                    {image.url ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={image.url}
                                            alt={image.alt || t('preview.imageAlt')}
                                            className="size-14 rounded-md object-cover"
                                        />
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('assets.overview.images.empty')}
                        </p>
                    )}
                </OverviewCard>

                {/* The overview is a decision surface, not a second copy of the tabs. Script, visual
                    directions and audio all have their own tab, so they fold away behind one
                    disclosure and the two decisions that only exist here stay open. */}
                <details
                    className="rounded-xl border border-border/60 p-4 md:col-span-2"
                    data-testid="assets-overview-more"
                >
                    <summary className="cursor-pointer text-sm font-semibold">
                        {t('assets.overview.more')}
                    </summary>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                <OverviewCard
                    id="asset-script"
                    title={t('assets.overview.script.title')}
                    icon={FileText}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'content', 'scripts')}
                        >
                            {t('assets.overview.script.open')}
                        </Link>
                    }
                >
                    {script ? (
                        <>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline">{assetStatusLabel(t, script.status)}</Badge>
                                <span className="text-xs text-muted-foreground">
                                    {t('assets.scripts.version', {
                                        version: script.version,
                                        scenes: script.sections.length,
                                    })}
                                </span>
                            </div>
                            {excerpt ? (
                                <p dir="auto" className="line-clamp-2 text-xs text-muted-foreground">
                                    {excerpt}
                                </p>
                            ) : null}
                        </>
                    ) : (
                        <>
                            <p className="text-xs text-muted-foreground">
                                {t('assets.overview.script.empty')}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {t('assets.scripts.empty', {
                                    hint: mayEdit
                                        ? t('assets.scripts.emptyEditor')
                                        : t('assets.scripts.emptyViewer'),
                                })}
                            </p>
                            <Button
                                className="h-9"
                                disabled={!mayEdit || generateScript.isPending}
                                onClick={() =>
                                    generateScript.mutate(projectId, { onError: onGenerationError })
                                }
                            >
                                {generateScript.isPending ? (
                                    <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Sparkles className="me-2 size-4" aria-hidden="true" />
                                )}
                                {t('assets.generate')}
                            </Button>
                            <GenerationIndicator />
                        </>
                    )}
                </OverviewCard>

                <OverviewCard
                    id="asset-visual-directions"
                    title={t('assets.overview.visualDirections.title')}
                    icon={Waypoints}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'content', 'scripts')}
                        >
                            {t('assets.overview.script.open')}
                        </Link>
                    }
                >
                    {directions.length > 0 ? (
                        <ul className="space-y-1">
                            {directions.slice(0, 3).map((section) => (
                                <li
                                    key={section.order}
                                    dir="auto"
                                    className="line-clamp-2 text-xs text-muted-foreground"
                                >
                                    {section.visualDirection}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('assets.overview.visualDirections.empty')}
                        </p>
                    )}
                </OverviewCard>

                <OverviewCard
                    id="asset-transitions"
                    title={t('assets.overview.transitions.title')}
                    icon={Waypoints}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'content', 'scripts')}
                        >
                            {t('assets.overview.script.open')}
                        </Link>
                    }
                >
                    {transitions.length > 0 ? (
                        <ul className="flex flex-wrap gap-2">
                            {transitions.map((section) => (
                                <li
                                    key={section.order}
                                    className="rounded-md border border-border/60 px-2 py-1 text-xs"
                                >
                                    <bdi dir="ltr">{section.transition}</bdi> ·{' '}
                                    <span>{SCENE_TRANSITION_LABELS[section.transition]}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('assets.overview.transitions.empty')}
                        </p>
                    )}
                </OverviewCard>

                <OverviewCard
                    id="asset-audio"
                    title={t('assets.overview.audio.title')}
                    icon={Music}
                    action={
                        <Link
                            className="text-xs font-medium underline-offset-4 hover:underline"
                            href={destinationLink(projectId, 'audio', 'narration')}
                        >
                            {t('assets.overview.audio.open')}
                        </Link>
                    }
                >
                    <p className="text-xs text-muted-foreground">
                        {t('assets.overview.audio.count', { count: audioRows.length })}
                    </p>
                    {audioRow ? (
                        <Badge variant="outline">{assetStatusLabel(t, audioRow.status)}</Badge>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('assets.overview.audio.empty')}
                        </p>
                    )}
                </OverviewCard>
                    </div>
                </details>
            </div>

            {!mayEdit && (
                <p className="text-sm text-muted-foreground">{t('assets.viewerNote')}</p>
            )}
        </div>
    );
}
