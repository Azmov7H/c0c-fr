'use client';

import dynamic from 'next/dynamic';
import { Volume2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { audioLayerOf, type AudioAssetType } from '@/features/audio/types';
import { useProjectVideo } from '@/features/advertisements/hooks/use-advertisements';
import { useProjectScripts } from '@/features/scripts/hooks/use-scripts';
import { validateVoiceoverSegments, type SceneVoiceRow, type SceneVoiceStatus } from '../../lib/voiceover-status';
import { toApiError } from '@/lib/api-error';

import type { ProjectRole } from '../../types';

function TabSkeleton() {
    const t = useTranslations('workspace');
    return (
        <div className="space-y-3" role="status" aria-label={t('tabs.loading')}>
            <Skeleton className="h-10 w-64 rounded-lg" />
            <Skeleton className="h-32 w-full rounded-xl" />
        </div>
    );
}

const VoicePanel = dynamic(
    () => import('@/features/advertisements/components/voice-panel').then((mod) => mod.VoicePanel),
    { ssr: false, loading: () => <TabSkeleton /> }
);

/**
 * WP5 — the Audio destination owns voice and project audio layers. The scene
 * list comes from the newest non-deleted server script; voice state comes only
 * from the stored VoiceoverRecord. D8, provider capabilities and retry remain
 * inside the reused VoicePanel.
 */
export function AudioTab({ projectId, role }: { projectId: string; role: ProjectRole }) {
    const t = useTranslations('workspace');
    const tm = useTranslations('media');
    const video = useProjectVideo(projectId);
    const audio = useProjectAudio(projectId);
    const scripts = useProjectScripts(projectId);
    const canEdit = role === 'owner' || role === 'editor';

    if (video.isLoading || audio.isLoading || scripts.isLoading) {
        return <TabSkeleton />;
    }

    if (video.isError) {
        return (
            <Alert variant="destructive">
                <AlertTitle>{t('shell.loadErrorTitle')}</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center gap-3">
                    {toApiError(video.error, t('shell.loadErrorFallback')).message}
                    <Button variant="outline" className="h-11" onClick={() => video.refetch()}>
                        {t('shell.retry')}
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }

    const detail = video.data?.detail;
    const layers = audio.data ?? [];
    const script = [...(scripts.data ?? [])]
        .filter((row) => !row.isDeleted && row.sections.length > 0)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const narration = (script?.sections ?? [])
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((section) => section.narration || section.content);
    const voiceover = detail?.advertisement.voiceover;
    const activeScriptId = detail?.script?.id ?? script?.id;
    // Generation-flow ads store narration as a project audio layer plus
    // per-scene probe timings on the advertisement, with no VoiceoverRecord.
    // Prefer a completed, current narration layer so an older failed row never
    // hides a playable track.
    const narrationTrack = layers
        .filter(
            (row) =>
                !row.isDeleted &&
                audioLayerOf(row) === 'narration' &&
                row.status === 'completed' &&
                // A narration too long for one file is stored as ordered parts
                // with no fileUrl; it is still a finished narration.
                (Boolean(row.fileUrl) || (row.narrationSegments?.length ?? 0) > 0)
        )
        .sort(
            (a, b) =>
                Number(b.isCurrent) - Number(a.isCurrent) ||
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )[0];
    const analysisSegments = (detail?.advertisement.audioAnalysis?.segments ?? [])
        .slice()
        .sort((a, b) => a.startSec - b.startSec);
    const generationFlow = !voiceover && analysisSegments.length > 0;
    const rows: SceneVoiceRow[] = generationFlow
        ? narration.map((text, index) => {
              const segment = analysisSegments[index];
              return {
                  index,
                  text,
                  status: narrationTrack ? 'ready' : 'missing',
                  durationSec: segment
                      ? Math.max(1, Math.round(segment.endSec - segment.startSec))
                      : undefined,
              };
          })
        : validateVoiceoverSegments(narration, voiceover, activeScriptId);
    const staleScript = Boolean(
        voiceover && activeScriptId && voiceover.scriptId && voiceover.scriptId !== activeScriptId
    );
    const canGenerateMissing = !staleScript && rows.some((row) => row.status !== 'ready');

    const statusLabel = (status: SceneVoiceStatus) => {
        switch (status) {
            case 'ready':
                return t('audio.ready');
            case 'failed':
                return t('audio.failed');
            case 'invalid':
                return t('audio.invalid');
            case 'missing':
                return t('audio.missing');
        }
    };

    const countOf = (layer: AudioAssetType) =>
        layers.filter((row) => !row.isDeleted && audioLayerOf(row) === layer).length;

    return (
        <section id="narration" className="space-y-6" aria-labelledby="audio-heading">
            <div className="space-y-1">
                <h2 id="audio-heading" className="text-xl font-semibold">
                    {t('tabs.audio')}
                </h2>
                <p className="text-sm text-muted-foreground">{t('assets.audio.description')}</p>
            </div>

            {detail ? (
                <VoicePanel
                    detail={detail}
                    playbackUrl={
                        narrationTrack?.fileUrl ?? narrationTrack?.narrationSegments?.[0]?.fileUrl
                    }
                    canEdit={canEdit}
                    compact
                    canGenerateMissing={canGenerateMissing}
                    generateLabel={
                        canGenerateMissing ? t('audio.regenerateMissing') : t('audio.noMissing')
                    }
                />
            ) : (
                <EmptyState
                    title={t('tabs.audio')}
                    description={t('assets.audio.empty')}
                    icon={Volume2}
                />
            )}

            {voiceover?.scriptVersion !== undefined ? (
                <p className="text-xs text-muted-foreground">
                    {t('audio.storedVersion', { version: voiceover.scriptVersion })}
                </p>
            ) : null}
            {staleScript ? (
                <p role="status" className="text-sm text-muted-foreground">
                    {t('audio.staleScript')}
                </p>
            ) : null}

            {generationFlow && narrationTrack?.fileUrl ? (
                <div className="space-y-1.5">
                    <span className="text-xs font-medium">{tm('audio.narration')}</span>
                    <audio
                        controls
                        preload="none"
                        src={narrationTrack.fileUrl}
                        className="w-full sm:w-96"
                        aria-label={t('audio.fullTrackAria')}
                    />
                </div>
            ) : null}

            {narrationTrack && !narrationTrack.fileUrl && narrationTrack.narrationSegments?.length ? (
                <div className="space-y-1.5">
                    <span className="text-xs font-medium">
                        {tm('audio.narration')} · {narrationTrack.narrationSegments.length}
                    </span>
                    <div className="space-y-1.5">
                        {narrationTrack.narrationSegments.map((part) => (
                            <audio
                                key={`${part.index}-${part.fileUrl}`}
                                controls
                                preload="none"
                                src={part.fileUrl}
                                className="w-full sm:w-96"
                                aria-label={t('audio.sceneNarrationAria', { n: part.index + 1 })}
                            />
                        ))}
                    </div>
                </div>
            ) : null}

            {rows.length ? (
                <section aria-labelledby="audio-scenes-heading" className="space-y-2">
                    <h3 id="audio-scenes-heading" className="text-base font-semibold">
                        {t('audio.scenesTitle')}
                    </h3>
                    <ul className="space-y-2">
                        {rows.map((row) => (
                            <li
                                key={row.index}
                                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border/50 p-3 text-sm"
                            >
                                <span className="font-medium">{t('audio.scene', { n: row.index + 1 })}</span>
                                <span dir="auto" className="min-w-0 flex-1 text-muted-foreground">
                                    <bdi>{row.text}</bdi>
                                </span>
                                <span className="text-xs">{statusLabel(row.status)}</span>
                                {row.durationSec ? (
                                    <span className="text-xs text-muted-foreground">
                                        {t('audio.duration', { seconds: row.durationSec })}
                                    </span>
                                ) : null}
                                {row.fileUrl ? (
                                    <audio
                                        controls
                                        preload="none"
                                        src={row.fileUrl}
                                        className="w-full sm:w-64"
                                        aria-label={t('audio.sceneNarrationAria', { n: row.index + 1 })}
                                    />
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            <div id="effects" className="grid gap-3 sm:grid-cols-2">
                {(['narration', 'music', 'sfx', 'soundmail'] as const).map((layer) => (
                    <p key={layer} className="rounded-lg border border-border p-4 text-sm">
                        <span className="font-medium">
                            {t('audio.layerRecords', {
                                title:
                                    layer === 'narration'
                                        ? tm('audio.narration')
                                        : layer === 'music'
                                          ? tm('audio.music')
                                          : layer === 'sfx'
                                            ? tm('audio.sfx')
                                            : tm('audio.soundMail'),
                                count: countOf(layer),
                            })}
                        </span>
                    </p>
                ))}
            </div>
        </section>
    );
}
