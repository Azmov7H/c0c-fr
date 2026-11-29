'use client';

import { useState } from 'react';
import { Download, FileImage, Music, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { audioLayerOf, type AudioAssetType, type AudioSuggestion } from '@/features/audio/types';
import { GenerationIndicator } from '@/features/billing/components/generation-indicator';
import {
    useCreateMedia,
    useDeleteMedia,
    useMediaAllowance,
    useProjectMedia,
    useRegenerateMedia,
} from '@/features/media/hooks/use-media';
import {
    useGenerateThumbnail,
    useProjectThumbnails,
    useRegenerateThumbnail,
} from '@/features/thumbnails/hooks/use-thumbnails';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { UnsplashAttribution } from '@/features/images/components/unsplash-attribution';
import { useTrackImageDownload } from '@/features/images/hooks/use-images';
import {
    unsplashMetadataFromPhoto,
    unsplashMetadataOf,
    type UnsplashPhoto,
} from '@/features/images/types';
import type { MediaItem } from '@/features/media/services/media.service';
import type { Thumbnail, ThumbnailStatus } from '@/features/thumbnails/types';

/**
 * The Unsplash dialog is loaded only when someone picks a photo; the project
 * page has a first-load budget and the library is not the default tab.
 */
const ImagePicker = dynamic(
    () => import('@/features/images/components/image-picker').then((m) => m.ImagePicker),
    { ssr: false, loading: () => <Skeleton className="h-8 w-32 rounded-md" /> }
);

const MEDIA_SLOTS = [0, 1, 2] as const;

function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

function ThumbnailStatusText({ status }: { status: ThumbnailStatus }) {
    const t = useTranslations('media');
    switch (status) {
        case 'pending':
            return t('thumbnail.status.pending');
        case 'generating':
            return t('thumbnail.status.generating');
        case 'completed':
            return t('thumbnail.status.completed');
        case 'error':
            return t('thumbnail.status.error');
    }
}

function AudioStatusText({ status }: { status: string }) {
    const t = useTranslations('media');
    switch (status) {
        case 'pending':
            return t('audio.status.pending');
        case 'analyzing':
            return t('audio.status.analyzing');
        case 'completed':
            return t('audio.status.completed');
        case 'error':
            return t('audio.status.error');
        default:
            return t('audio.unknown');
    }
}

/** Read-only record summary. Playback and generation belong to the Audio tab. */
function AudioSummary({
    layer,
    rows,
    projectId,
}: {
    layer: AudioAssetType;
    rows: AudioSuggestion[];
    projectId: string;
}) {
    const t = useTranslations('media');
    const title =
        layer === 'narration'
            ? t('audio.narration')
            : layer === 'music'
              ? t('audio.music')
              : layer === 'sfx'
                ? t('audio.sfx')
                : t('audio.soundMail');
    const current = rows.find((row) => row.isCurrent) ?? rows[0];

    return (
        <Card id={`audio-${layer}`}>
            <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                    <CardTitle className="flex items-center gap-2">
                        <Music className="size-4" aria-hidden="true" /> {title}
                    </CardTitle>
                    <GenerationIndicator className="mt-1" />
                </div>
                <span className="text-xs text-muted-foreground">
                    {t('audio.records', { count: rows.length })}
                </span>
            </CardHeader>
            <CardContent>
                {current ? (
                    <p className="text-sm text-muted-foreground">
                        <AudioStatusText status={current.status} />
                        {' · '}
                        {t('audio.duration', {
                            duration: current.durationSeconds
                                ? formatDuration(current.durationSeconds)
                                : t('audio.unknown'),
                            source: current.fileUrl
                                ? current.source ?? t('audio.generated')
                                : t('audio.unknown'),
                        })}
                    </p>
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {t('audio.empty', { title: title.toLowerCase() })}
                    </p>
                )}
                {!current?.fileUrl && current ? (
                    <p className="mt-1 text-xs text-muted-foreground">{t('audio.suggestionsOnly')}</p>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                    {t('audio.manage', { projectId })}
                </p>
            </CardContent>
        </Card>
    );
}

function slotOf(item: MediaItem | undefined): number | undefined {
    const slot = (item?.metadata as { slot?: unknown } | undefined)?.slot;
    return typeof slot === 'number' ? slot : undefined;
}

export function MediaWorkspace({ projectId }: { projectId: string }) {
    const t = useTranslations('media');
    const tw = useTranslations('workspace');
    const projects = useProjects({ limit: 100 });
    const project = projects.data?.data.find((candidate) => candidate._id === projectId);
    const thumbnails = useProjectThumbnails(projectId);
    const media = useProjectMedia(projectId);
    const audio = useProjectAudio(projectId);
    const allowance = useMediaAllowance(projectId);
    const regenMedia = useRegenerateMedia(projectId);
    const createMedia = useCreateMedia(projectId);
    const deleteMedia = useDeleteMedia(projectId);
    const regenThumb = useRegenerateThumbnail();
    const generateThumb = useGenerateThumbnail();
    const trackDownload = useTrackImageDownload();
    const [imgError, setImgError] = useState<Record<string, boolean>>({});
    const [reviewId, setReviewId] = useState<string | null>(null);

    const loading = thumbnails.isLoading || media.isLoading || audio.isLoading;
    if (loading) {
        return (
            <div className="grid gap-6" role="status" aria-label={tw('media.loading')}>
                <Skeleton className="h-64 rounded-2xl" />
                <Skeleton className="h-40 rounded-2xl" />
            </div>
        );
    }

    // WP4: all server rows are candidates. A highlight is a local review aid;
    // no backend field accepts a persisted "primary" selection.
    const candidates = (thumbnails.data ?? [])
        .filter((row) => !row.isDeleted)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const reviewed = candidates.find((row) => row.id === reviewId);
    const thumbnailUsed = allowance.data?.thumbnail.used ?? 0;
    const thumbnailLimit = allowance.data?.thumbnail.limit ?? null;
    const thumbnailAtCap = thumbnailLimit !== null && thumbnailUsed >= thumbnailLimit;

    const imageRows = (media.data?.data ?? [])
        .filter((row) => row.category === 'image' && slotOf(row) !== undefined)
        .sort((a, b) => (slotOf(a) ?? 0) - (slotOf(b) ?? 0));
    const imagesUsed = allowance.data?.images.used ?? 0;
    const imagesLimit = allowance.data?.images.limit ?? null;
    const imagesAtCap = imagesLimit !== null && imagesUsed >= imagesLimit;
    const freeSlot = MEDIA_SLOTS.find((slot) => !imageRows.some((row) => slotOf(row) === slot));

    const applyPhoto = (slot: number, item: MediaItem | undefined, photo: UnsplashPhoto) => {
        const metadata = { ...unsplashMetadataFromPhoto(photo), slot };
        if (item) {
            regenMedia.mutate({
                id: item._id,
                fileUrl: photo.imageUrl,
                thumbnailUrl: photo.thumbnailUrl,
                source: 'external',
                metadata,
                width: photo.width,
                height: photo.height,
            });
            return;
        }
        createMedia.mutate({
            title: photo.altDescription || photo.photographerName || t('gallery.untitled'),
            description: photo.description,
            category: 'image',
            source: 'external',
            mimeType: 'image/jpeg',
            fileUrl: photo.imageUrl,
            thumbnailUrl: photo.thumbnailUrl,
            width: photo.width,
            height: photo.height,
            metadata,
            projectId,
        });
    };

    const track = (item: Thumbnail | MediaItem) => {
        const unsplash = unsplashMetadataOf(item.metadata);
        if (!unsplash) return;
        trackDownload.mutate({
            photoId: unsplash.photoId,
            downloadLocation: unsplash.downloadLocation,
        });
    };

    const audioRows = audio.data ?? [];
    const grouped = (layer: AudioAssetType) => audioRows.filter((row) => audioLayerOf(row) === layer);
    const hasLegacy = audioRows.some((row) => row.assetType === undefined);

    return (
        <div className="grid gap-6">
            <Card id="thumbnail">
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <FileImage className="size-4" aria-hidden="true" /> {t('thumbnail.title')}
                        </CardTitle>
                        <GenerationIndicator className="mt-1" />
                        <p className="mt-1 text-xs text-muted-foreground">
                            {t('thumbnail.candidates', { count: candidates.length })}
                        </p>
                    </div>
                    <Button
                        size="sm"
                        className="h-11"
                        disabled={thumbnailAtCap || generateThumb.isPending}
                        onClick={() => generateThumb.mutate({ projectId })}
                    >
                        <RefreshCw className="me-1 size-4" aria-hidden={generateThumb.isPending} />
                        {t('thumbnail.generate')}
                    </Button>
                </CardHeader>
                <CardContent>
                    {candidates.length ? (
                        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {candidates.map((candidate, index) => {
                                const unsplash = unsplashMetadataOf(candidate.metadata);
                                const url = candidate.imageUrl;
                                return (
                                    <li
                                        key={candidate.id}
                                        className={
                                            reviewed?.id === candidate.id
                                                ? 'space-y-2 rounded-xl border border-primary p-3'
                                                : 'space-y-2 rounded-xl border border-border/50 p-3'
                                        }
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                                                {t('gallery.imageAlt', { n: index + 1 })}
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                <ThumbnailStatusText status={candidate.status} />
                                            </span>
                                        </div>
                                        {url ? (
                                            imgError[candidate.id] ? (
                                                <p className="p-4 text-sm text-muted-foreground">
                                                    {t('thumbnail.expired')}
                                                </p>
                                            ) : (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={url}
                                                    alt={t('thumbnail.alt')}
                                                    className="aspect-video w-full rounded-lg object-cover"
                                                    onError={() =>
                                                        setImgError((state) => ({ ...state, [candidate.id]: true }))
                                                    }
                                                />
                                            )
                                        ) : (
                                            <div className="aspect-video rounded-lg bg-muted" aria-hidden="true" />
                                        )}
                                        <p className="text-xs text-muted-foreground">
                                            {t('thumbnail.dimensions', {
                                                width: candidate.dimensions?.width ?? 0,
                                                height: candidate.dimensions?.height ?? 0,
                                            })}
                                        </p>
                                        {unsplash ? <UnsplashAttribution photo={unsplash} /> : null}
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-11"
                                                aria-pressed={reviewed?.id === candidate.id}
                                                onClick={() => setReviewId(candidate.id)}
                                            >
                                                {t('thumbnail.review')}
                                            </Button>
                                            {url ? (
                                                <Button asChild size="sm" variant="ghost" className="h-11">
                                                    <a
                                                        href={url}
                                                        download="thumbnail.png"
                                                        rel="noreferrer"
                                                        onClick={() => track(candidate)}
                                                    >
                                                        <Download className="me-1 size-4" aria-hidden="true" />
                                                        {t('download')}
                                                    </a>
                                                </Button>
                                            ) : null}
                                            <ImagePicker
                                                selected={unsplash}
                                                triggerLabel={t('thumbnail.replace')}
                                                orientation="landscape"
                                                onSelect={(photo) =>
                                                    regenThumb.mutate({ id: candidate.id, image: photo })
                                                }
                                            />
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="h-11"
                                                disabled={regenThumb.isPending}
                                                onClick={() => regenThumb.mutate({ id: candidate.id })}
                                            >
                                                <RefreshCw className="me-1 size-4" aria-hidden={regenThumb.isPending} />
                                                {t('regenerate')}
                                            </Button>
                                        </div>
                                        {reviewed?.id === candidate.id ? (
                                            <p role="status" className="text-xs font-semibold">
                                                {t('thumbnail.reviewSelected')}
                                            </p>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('thumbnail.empty')}</p>
                    )}
                    {reviewed ? (
                        <p role="note" className="mt-3 text-xs text-muted-foreground">
                            {t('thumbnail.primaryBlocked')}
                        </p>
                    ) : null}
                    {project?.thumbnailUrl ? (
                        <p role="note" className="mt-1 text-xs text-muted-foreground">
                            {t('thumbnail.projectCover')}
                        </p>
                    ) : null}
                    {allowance.data?.thumbnail ? (
                        <p className="mt-3 text-xs text-muted-foreground">
                            {t('thumbnail.usage', { used: thumbnailUsed, limit: thumbnailLimit ?? '∞' })}
                            {thumbnailAtCap ? ` ${t('thumbnail.atLimit')}` : ''}
                        </p>
                    ) : null}
                </CardContent>
            </Card>

            <Card id="gallery">
                <CardHeader className="flex-row items-center justify-between gap-3">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <FileImage className="size-4" aria-hidden="true" /> {t('gallery.title')}
                        </CardTitle>
                        <p className="mt-1 text-xs text-muted-foreground">
                            {t('gallery.count', { count: imageRows.length })}
                        </p>
                    </div>
                    {imagesAtCap || freeSlot === undefined ? null : (
                        <ImagePicker
                            selected={undefined}
                            triggerLabel={t('gallery.pick')}
                            orientation="squarish"
                            onSelect={(photo) => applyPhoto(freeSlot, undefined, photo)}
                        />
                    )}
                </CardHeader>
                <CardContent>
                    {imageRows.length ? (
                        <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
                            {imageRows.map((item) => {
                                const slot = slotOf(item) ?? 0;
                                const key = `slot-${slot}`;
                                const unsplash = unsplashMetadataOf(item.metadata);
                                const sceneRef =
                                    typeof (item.metadata as { sceneRef?: unknown } | undefined)?.sceneRef === 'string'
                                        ? String((item.metadata as { sceneRef: string }).sceneRef)
                                        : undefined;
                                return (
                                    <li key={item._id} className="w-56 shrink-0 snap-start space-y-2">
                                        <div className="overflow-hidden rounded-xl border border-border/50">
                                            {item.fileUrl && !imgError[key] ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={item.fileUrl}
                                                    alt={unsplash?.altDescription || t('gallery.imageAlt', { n: slot + 1 })}
                                                    className="aspect-square w-full object-cover"
                                                    onError={() =>
                                                        setImgError((state) => ({ ...state, [key]: true }))
                                                    }
                                                />
                                            ) : (
                                                <p className="flex aspect-square items-center justify-center p-4 text-sm text-muted-foreground">
                                                    {t('gallery.expired')}
                                                </p>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {t('gallery.slot', { n: slot + 1 })}
                                            {item.width && item.height
                                                ? ` · ${t('gallery.dimensions', { width: item.width, height: item.height })}`
                                                : ''}
                                        </p>
                                        {sceneRef ? (
                                            <p className="text-xs text-muted-foreground">
                                                {t('gallery.scene', { ref: sceneRef })}
                                            </p>
                                        ) : null}
                                        {unsplash ? <UnsplashAttribution photo={unsplash} /> : null}
                                        <div className="flex flex-wrap gap-2">
                                            <ImagePicker
                                                selected={unsplash}
                                                triggerLabel={t('gallery.replace')}
                                                orientation="squarish"
                                                onSelect={(photo) => applyPhoto(slot, item, photo)}
                                                onClear={() => deleteMedia.mutate(item._id)}
                                            />
                                            {item.fileUrl ? (
                                                <Button asChild size="sm" variant="ghost" className="h-11">
                                                    <a
                                                        href={item.fileUrl}
                                                        download={`image-${slot + 1}.jpg`}
                                                        rel="noreferrer"
                                                        onClick={() => track(item)}
                                                    >
                                                        <Download className="me-1 size-4" aria-hidden="true" />
                                                        {t('download')}
                                                    </a>
                                                </Button>
                                            ) : null}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted-foreground">{t('gallery.emptyGallery')}</p>
                    )}
                    {allowance.data?.images ? (
                        <p className="mt-3 text-xs text-muted-foreground">
                            {imagesAtCap
                                ? t('gallery.atLimit', { used: imagesUsed, limit: imagesLimit ?? 0 })
                                : t('gallery.usage', { used: imagesUsed, limit: imagesLimit ?? '∞' })}
                        </p>
                    ) : null}
                </CardContent>
            </Card>

            <AudioSummary layer="narration" rows={grouped('narration')} projectId={projectId} />
            <AudioSummary layer="music" rows={grouped('music')} projectId={projectId} />
            <AudioSummary layer="sfx" rows={grouped('sfx')} projectId={projectId} />
            <AudioSummary layer="soundmail" rows={grouped('soundmail')} projectId={projectId} />
            {hasLegacy ? (
                <p role="note" className="text-sm text-muted-foreground">
                    {t('audio.legacyNote')}
                </p>
            ) : null}
        </div>
    );
}
