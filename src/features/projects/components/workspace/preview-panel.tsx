'use client';

import { useTranslations } from 'next-intl';
import { FileText, Image as ImageIcon, PackageOpen } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useProjectVideo } from '@/features/advertisements/hooks/use-advertisements';
import { useProjectMedia } from '@/features/media/hooks/use-media';
import dynamic from 'next/dynamic';
import { useProjectScripts } from '@/features/scripts/hooks/use-scripts';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { audioLayerOf } from '@/features/audio/types';
import { useProjectThumbnails } from '@/features/thumbnails/hooks/use-thumbnails';
import { SCENE_TRANSITION_LABELS } from '@/features/scripts/lib/transition-labels';
import { unsplashMetadataOf } from '@/features/images/types';
import { UnsplashAttribution } from '@/features/images/components/unsplash-attribution';
import { MediaAttribution } from '@/features/media/components/media-attribution';

import { useProject } from '../../hooks/use-projects';
import { sceneImages } from '../../lib/stages';
import { missingAssetLabel } from '../../lib/workspace-labels';
import { validateVoiceoverSegments, type SceneVoiceStatus } from '../../lib/voiceover-status';
import type { ReadableScene } from './preview-script-reader';

// The sound review card is only needed on this tab; keeping its audio hooks
// and markup out of the route's first load leaves the project route inside its
// 260 kB budget.
const PreviewSoundCard = dynamic(
    () => import('./preview-sound-card').then((mod) => mod.PreviewSoundCard),
    { ssr: false, loading: () => null }
);

// Same reason as the sound card: the readable script is a separate chunk so the
// project route's first load does not grow.
const PreviewScriptReader = dynamic(
    () => import('./preview-script-reader').then((mod) => mod.PreviewScriptReader),
    { ssr: false, loading: () => null }
);

/**
 * WP6 — a read-only review surface. The cover follows stored project/thumbnail
 * precedence, scene images are real Media rows, and narration comes only from
 * stored voiceover segments. Nothing on this panel generates, edits or
 * downloads an asset; the export action stays in the workspace shell.
 */
export function PreviewPanel({ projectId }: { projectId: string }) {
    const t = useTranslations('workspace');
    const project = useProject(projectId);
    const scripts = useProjectScripts(projectId);
    const thumbnails = useProjectThumbnails(projectId);
    const media = useProjectMedia(projectId);
    const video = useProjectVideo(projectId);
    const audio = useProjectAudio(projectId);

    const loading =
        project.isLoading ||
        scripts.isLoading ||
        thumbnails.isLoading ||
        media.isLoading ||
        video.isLoading;
    if (loading) {
        return (
            <div className="space-y-3" role="status" aria-label={t('preview.loading')}>
                <Skeleton className="h-64 w-full rounded-2xl" />
                <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
        );
    }

    const script = [...(scripts.data ?? [])]
        .filter((row) => !row.isDeleted && row.sections.length > 0)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

    const thumbnail = [...(thumbnails.data ?? [])]
        .filter((row) => !row.isDeleted && row.status === 'completed' && row.imageUrl)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const thumbUrl = project.data?.thumbnailUrl ?? thumbnail?.imageUrl;

    const images = sceneImages(media.data?.data ?? []);

    const detail = video.data?.detail;
    const voiceover = detail?.advertisement.voiceover;
    const sections = (script?.sections ?? []).slice().sort((a, b) => a.order - b.order);
    const narration = sections.map((section) => section.narration || section.content);
    const voiceRows = validateVoiceoverSegments(narration, voiceover, detail?.script?.id ?? script?.id);
    const voiceByIndex = new Map(voiceRows.map((row) => [row.index, row]));
    const readyVoices = voiceRows.filter((row) => row.status === 'ready').length;

    // The spoken line, never the scene title: this is what the reader shows.
    const readableScenes: ReadableScene[] = sections.map((section, index) => {
        const voice = voiceByIndex.get(index);
        return {
            order: section.order,
            text: section.narration || section.content,
            durationSeconds: section.durationSeconds,
            voiceStatus: voice?.status,
            voiceUrl: voice?.fileUrl,
        };
    });

    // The narration that actually exists is the project's audio asset, which may
    // be stored as ordered parts with no merged file and is not what the
    // advertisement's per-scene voiceover record tracks. Without this the panel
    // reported every scene as failed while 32 playable parts were on disk.
    const narrationRow = (audio.data ?? []).find(
        (row) => !row.isDeleted && audioLayerOf(row) === 'narration'
    );
    const narrationParts = (narrationRow?.narrationSegments ?? []).filter((part) => Boolean(part.fileUrl));
    const narrationUrl = narrationRow?.fileUrl ?? narrationParts[0]?.fileUrl;
    const hasStoredNarration = Boolean(narrationUrl);

    const missing: string[] = [];
    if (!script) missing.push(missingAssetLabel(t, 'script'));
    if (!thumbUrl) missing.push(missingAssetLabel(t, 'thumbnail'));
    if (images.length === 0) missing.push(missingAssetLabel(t, 'sceneImages'));
    if (!hasStoredNarration && (voiceRows.length === 0 || voiceRows.some((row) => row.status !== 'ready'))) {
        missing.push(missingAssetLabel(t, 'narration'));
    }

    if (!script && !thumbUrl && images.length === 0 && voiceRows.length === 0) {
        return (
            <div className="space-y-6">
                <EmptyState
                    title={t('preview.emptyTitle')}
                    description={t('preview.emptyDescription')}
                    icon={PackageOpen}
                />
                {/* A project can hold audio before it holds anything else. */}
                <PreviewSoundCard projectId={projectId} />
            </div>
        );
    }

    const statusLabel = (status: SceneVoiceStatus) => {
        switch (status) {
            case 'ready':
                return t('preview.voiceReady');
            case 'failed':
                return t('preview.voiceFailed');
            case 'invalid':
                return t('preview.voiceStale');
            case 'missing':
                return t('preview.voiceMissing');
        }
    };

    const imageFor = (order: number) =>
        images.find((item) => {
            const slot = (item.metadata as { slot: number }).slot;
            return slot === order - 1 || slot === order;
        }) ??
        images.find((item) => {
            const sceneRef = (item.metadata as { sceneRef?: unknown }).sceneRef;
            return typeof sceneRef === 'string' && sceneRef === script?.id;
        });

    return (
        <div className="space-y-6">
            {missing.length > 0 ? (
                <p className="text-sm text-muted-foreground" role="status">
                    {t('preview.stillMissing', { list: missing.join(', ') })}
                </p>
            ) : null}

            {thumbUrl ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <ImageIcon className="size-4" aria-hidden="true" />
                            {t('preview.thumbnailTitle')}
                        </CardTitle>
                        <CardDescription>{t('preview.thumbnailDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-hidden rounded-xl border border-border/50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={thumbUrl}
                                alt={t('preview.thumbnailAlt')}
                                className="aspect-video w-full object-cover"
                            />
                        </div>
                        <p role="note" className="mt-2 text-xs text-muted-foreground">
                            {t('preview.thumbnailNote')}
                        </p>
                    </CardContent>
                </Card>
            ) : null}

            {images.length > 0 ? (
                <Card id="preview-images">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <ImageIcon className="size-4" aria-hidden="true" />
                            {t('preview.imagesTitle')}
                            <Badge variant="secondary">{images.length}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="flex snap-x gap-3 overflow-x-auto pb-2">
                            {images.map((item, index) => {
                                const unsplash = unsplashMetadataOf(item.metadata);
                                return (
                                    <li
                                        key={item._id}
                                        className="w-48 shrink-0 snap-start overflow-hidden rounded-xl border border-border/50"
                                    >
                                        {item.fileUrl ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={item.fileUrl}
                                                alt={t('preview.sceneImageAlt', { n: index + 1 })}
                                                className="aspect-video w-full object-cover"
                                            />
                                        ) : null}
                                        <MediaAttribution metadata={item.metadata} />
                                    </li>
                                );
                            })}
                        </ul>
                    </CardContent>
                </Card>
            ) : null}

            <PreviewSoundCard projectId={projectId} />

            {sections.length ? (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <FileText className="size-4" aria-hidden="true" />
                            {t('preview.scriptTitle')}
                            <Badge variant="secondary">
                                {t('preview.scriptVersion', { version: script?.version ?? 0 })}
                            </Badge>
                        </CardTitle>
                        <CardDescription>
                            {t('preview.scriptDetail', {
                                scenes: sections.length,
                                words: script?.wordCount ?? 0,
                            })}
                            {' · '}
                            {t('preview.narrationTitle')}{' '}
                            {readyVoices === 0 && hasStoredNarration
                                ? t('preview.narrationParts', { count: narrationParts.length || 1 })
                                : `${readyVoices}/${voiceRows.length}`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="read">
                            <TabsList>
                                <TabsTrigger value="read">{t('preview.viewRead')}</TabsTrigger>
                                <TabsTrigger value="scenes">{t('preview.viewScenes')}</TabsTrigger>
                            </TabsList>
                            <TabsContent value="read" className="mt-3">
                                <PreviewScriptReader
                                    scenes={readableScenes}
                                    narrationUrl={readyVoices === 0 ? narrationUrl : undefined}
                                    narrationParts={narrationParts.length}
                                />
                            </TabsContent>
                            <TabsContent value="scenes" className="mt-3">
                                <span id="preview-narration-playback" className="sr-only">
                                    {t('preview.narrationAria')}
                                </span>
                                {readyVoices === 0 && narrationUrl ? (
                                    <div className="mb-3 space-y-1.5">
                                        <span className="text-xs font-medium">{t('preview.fullNarration')}</span>
                                        <audio
                                            controls
                                            preload="none"
                                            src={narrationUrl}
                                            className="w-full sm:w-96"
                                            aria-label={t('preview.fullNarrationAria')}
                                            aria-describedby="preview-narration-playback"
                                        />
                                    </div>
                                ) : null}
                                <ol className="space-y-3">
                                    {sections.map((section, index) => {
                                        const voice = voiceByIndex.get(index);
                                        const image = imageFor(section.order);
                                        const transition = section.transition;
                                        return (
                                            <li
                                                key={section.order}
                                                className="rounded-lg border border-border/50 p-3"
                                            >
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-xs font-semibold">
                                                        {t('audio.scene', { n: index + 1 })}
                                                    </span>
                                                    {voice ? (
                                                        <span className="text-xs text-muted-foreground">
                                                            {statusLabel(voice.status)}
                                                        </span>
                                                    ) : null}
                                                    {section.durationSeconds ? (
                                                        <span className="text-xs text-muted-foreground">
                                                            <span className="sr-only">{t('preview.sceneDuration')}</span>
                                                            {t('preview.seconds', { seconds: section.durationSeconds })}
                                                        </span>
                                                    ) : null}
                                                    {transition ? (
                                                        <span className="text-xs text-muted-foreground">
                                                            <span className="sr-only">{t('preview.sceneTransition')}</span>
                                                            <bdi dir="ltr">{SCENE_TRANSITION_LABELS[transition]}</bdi>
                                                        </span>
                                                    ) : null}
                                                </div>
                                                <div className="mt-2 flex flex-wrap gap-3">
                                                    {image?.fileUrl ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={image.fileUrl}
                                                            alt={t('preview.sceneImageAlt', { n: index + 1 })}
                                                            className="h-20 w-32 rounded-md object-cover"
                                                        />
                                                    ) : null}
                                                    <p dir="auto" className="min-w-0 flex-1 whitespace-pre-wrap text-sm leading-6">
                                                        <span className="sr-only">{t('preview.sceneText')}</span>
                                                        <bdi>{section.content}</bdi>
                                                    </p>
                                                </div>
                                                {voice?.fileUrl ? (
                                                    <audio
                                                        controls
                                                        preload="none"
                                                        src={voice.fileUrl}
                                                        className="mt-2 w-full"
                                                        aria-label={t('preview.sceneVoiceAria', { n: index + 1 })}
                                                        aria-describedby="preview-narration-playback"
                                                    />
                                                ) : null}
                                            </li>
                                        );
                                    })}
                                        </ol>
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                </Card>
            ) : null}

        </div>
    );
}
