'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Loader2, OctagonX, Video } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useUrlLocale } from '@/i18n/locale';
import { getFormatters } from '@/lib/format';

import {
    useCancelRender,
    useDownloadRender,
    useRenderJob,
    useRenderJobs,
    useRetryRender,
    useStartRender,
    useSetTypeface,
    useSetVideoStyle,
} from '../hooks/use-advertisements';
import { AD_VIDEO_STYLES } from '@/features/generation/types';
import {
    isActiveRenderStatus,
    renderFailureActionKey,
    renderFailureReasonKey,
    renderPollIntervalMs,
    renderStateForPanel,
} from '../lib/render-status';
import { renderStatusLabel, stageLabel } from '../lib/labels';
import { advertisementsService } from '../services/advertisements.service';
import type { AdvertisementDetail } from '../types';
import { GateError } from './gate-error';
import { AlignmentStage } from './alignment-stage';
import { CaptionsTimingNotice } from './captions-timing-notice';
import { ImageDegradationNotice } from './image-degradation-notice';
import { RenderCostGate } from './render-cost-gate';

/** Waits before each playback attempt; the first is immediate. */
const PLAYBACK_RETRY_DELAYS_MS = [0, 800, 2_500];

/**
 * The MP4 lives behind the authenticated download route, and playback points the video element at
 * that route on this origin. The browser's own media stack streams it with the session cookie and
 * starts playing as bytes arrive.
 *
 * It used to fetch the whole file as a blob first, through the API client. That client aborts at
 * 30 seconds, and a minute of video streamed through the API takes about that long, so the fetch
 * was killed and the player showed "could not be loaded" for a file that plays fine. Fetching six
 * megabytes into memory before the first frame was the wrong shape for a preview anyway.
 */
function FinalVideoPlayer({
    id,
    mp4Url,
}: {
    id: string;
    mp4Url: string | null | undefined;
}) {
    const t = useTranslations('advertisements');
    // Attempts belong to the exact (advertisement, MP4) pair, so a new render starts clean without
    // resetting state inside an effect.
    const requestKey = `${id}\u0000${mp4Url ?? ''}`;
    const [attempts, setAttempts] = useState<{ key: string; attempt: number }>({
        key: requestKey,
        attempt: 0,
    });
    const [failedKey, setFailedKey] = useState<string | null>(null);
    const attempt = attempts.key === requestKey ? attempts.attempt : 0;

    if (!mp4Url) return null;
    if (failedKey === requestKey) {
        return (
            <Alert variant="destructive">
                <AlertDescription>{t('render.playerError')}</AlertDescription>
            </Alert>
        );
    }
    const src = `${advertisementsService.downloadUrl(id)}${
        attempt > 0 ? `?playback=${attempt}` : ''
    }`;
    return (
        <video
            key={src}
            className="w-full rounded-lg border border-border/60 bg-black"
            controls
            preload="metadata"
            src={src}
            aria-label={t('render.player')}
            onError={() => {
                if (attempt >= PLAYBACK_RETRY_DELAYS_MS.length - 1) {
                    setFailedKey(requestKey);
                    return;
                }
                const waitMs = PLAYBACK_RETRY_DELAYS_MS[attempt + 1];
                window.setTimeout(() => {
                    setAttempts({ key: requestKey, attempt: attempt + 1 });
                }, waitMs);
            }}
        />
    );
}

export function RenderPanel({
    detail,
    canEdit,
    compact = false,
}: {
    detail: AdvertisementDetail;
    canEdit: boolean;
    compact?: boolean;
}) {
    const t = useTranslations('advertisements');
    const locale = useUrlLocale();
    const formatters = getFormatters(locale);
    const id = detail.advertisement.id;
    const [resolution, setResolution] = useState<'720p' | '1080p'>(detail.plan.resolution);

    const jobs = useRenderJobs(id);
    const list = jobs.data ?? [];
    const active = list.find((job) => isActiveRenderStatus(job.status));
    const latest = list[0];
    const polled = useRenderJob(id, active?.id);
    const rawJob = polled.data ?? active ?? latest;
    // A job row that still says queued while the advertisement already carries the finished file is
    // the panel telling him the platform is stuck when it is not. The file wins.
    const jobState = renderStateForPanel(rawJob, detail.advertisement);
    const job = rawJob && jobState && jobState !== rawJob.status ? { ...rawJob, status: jobState } : rawJob;

    const [captions, setCaptions] = useState(detail.advertisement.captions ?? true);
    const [onVideoText, setOnVideoText] = useState(detail.advertisement.onVideoText ?? false);
    const setTypeface = useSetTypeface(id);
    const setVideoStyle = useSetVideoStyle(id);
    const start = useStartRender(id);
    const cancel = useCancelRender(id);
    const retry = useRetryRender(id);
    const download = useDownloadRender(id);
    const hasComposition = Boolean(detail.advertisement.compositionHash);
    const activeJob = job && isActiveRenderStatus(job.status) ? job : null;
    const generating = detail.advertisement.generating === true;

    return (
        <Card>
            <CardHeader className={compact ? 'pb-3' : undefined}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Video className="size-5" aria-hidden="true" />
                            {t('render.title')}
                        </CardTitle>
                        <CardDescription>{t('render.description')}</CardDescription>
                    </div>
                    <label className="flex min-w-0 max-w-full items-center gap-2 text-xs font-medium">
                        {t('render.resolution')}
                        <select
                            value={resolution}
                            onChange={(event) => setResolution(event.target.value as '720p' | '1080p')}
                            disabled={Boolean(activeJob) || start.isPending}
                            aria-label={t('render.resolution')}
                            className="flex h-9 min-w-0 max-w-full max-sm:max-w-[11rem] rounded-md border border-input bg-background px-2 py-1 text-sm"
                        >
                            <option value="720p">720p</option>
                            <option value="1080p">1080p</option>
                        </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium">
                        <input
                            type="checkbox"
                            checked={captions}
                            onChange={(event) => setCaptions(event.target.checked)}
                            disabled={Boolean(activeJob) || start.isPending}
                        />
                        {t('render.captions')}
                    </label>
                    {/* The style is a choice, not a label: the three are different documents, so the
                        panel lets a person change it on the ad they already have. A style the ad cannot
                        be drawn in yet says so here rather than coming back as a different video. */}
                    <fieldset className="space-y-2">
                        <legend className="text-xs font-medium">{t('render.styleLabel')}</legend>
                        <div className="flex flex-wrap gap-2">
                            {AD_VIDEO_STYLES.map((option) => {
                                const current = (detail.advertisement.videoStyle ?? 'images') === option;
                                return (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => {
                                            if (!current) setVideoStyle.mutate(option);
                                        }}
                                        aria-pressed={current}
                                        disabled={Boolean(activeJob) || setVideoStyle.isPending}
                                        className={`rounded-md border px-2.5 py-1.5 text-sm ${
                                            current
                                                ? 'border-primary bg-primary/10 text-foreground'
                                                : 'border-input text-muted-foreground'
                                        }`}
                                    >
                                        {t(`render.style.${option}`)}
                                    </button>
                                );
                            })}
                        </div>
                        {detail.advertisement.drawFallbackReason ? (
                            <p className="text-xs text-muted-foreground">{t('render.styleNeedsScenes')}</p>
                        ) : null}
                    </fieldset>
                    <label className="flex min-w-0 max-w-full items-center gap-2 text-xs font-medium">
                        {t('render.typeface')}
                        <select
                            value={detail.advertisement.typeface ?? 'default'}
                            onChange={(event) =>
                                setTypeface.mutate(event.target.value as 'default' | 'tajawal')
                            }
                            disabled={Boolean(activeJob) || setTypeface.isPending}
                            aria-label={t('render.typeface')}
                            className="flex h-9 min-w-0 max-w-full max-sm:max-w-[11rem] rounded-md border border-input bg-background px-2 py-1 text-sm"
                        >
                            {/* The option is the font's own name: on a phone the row is ~250px wide
                                and the old sentence clipped mid-word, which reads as broken. The
                                row's own label says this is the typeface. */}
                            <option value="default">{t('render.typefaceDefault')}</option>
                            <option value="tajawal">{t('render.typefaceTajawal')}</option>
                        </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium">
                        <input
                            type="checkbox"
                            checked={onVideoText}
                            onChange={(event) => setOnVideoText(event.target.checked)}
                            disabled={Boolean(activeJob) || start.isPending}
                        />
                        {t('render.onVideoText')}
                    </label>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {detail.advertisement.renderStale ? (
                    <Alert>
                        <AlertDescription>{t('render.stale')}</AlertDescription>
                    </Alert>
                ) : null}

                {/* The style is a choice, and a choice that could not be honoured has to say so on the
                    ad rather than in a log: the server records which builder drew the file. */}
                {detail.advertisement.drawFallbackReason ? (
                    <Alert>
                        <AlertDescription>
                            {t('render.drawnInstead', {
                                drawn: t(
                                    detail.advertisement.drawnWith === 'scenes'
                                        ? 'render.drawnScenes'
                                        : 'render.drawnMotion'
                                ),
                                reason: detail.advertisement.drawFallbackReason,
                            })}
                        </AlertDescription>
                    </Alert>
                ) : null}

                <GateError error={start.error} feature="ads.render" />
                <GateError error={retry.error} feature="ads.render.retry" />

                {jobs.error ? (
                    <Alert variant="destructive">
                        <AlertDescription>{t('render.jobsError')}</AlertDescription>
                        <Button
                            variant="outline"
                            size="sm"
                            className="mt-2 gap-2"
                            onClick={() => void jobs.refetch()}
                        >
                            {t('render.jobsRetry')}
                        </Button>
                    </Alert>
                ) : null}

                {/* The measuring stage sits where the person would press render, because that is
                    where the question "are the captions ready?" comes up. */}
                <AlignmentStage alignment={detail.advertisement.alignment} />

                {/* Only while a measurement is actually running: in the queued state there is nothing
                    to skip, and two controls that mean the same thing is worse than one. */}
                {!activeJob && detail.advertisement.alignment?.status === 'running' ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full whitespace-normal break-words text-center"
                        disabled={!canEdit || !hasComposition || start.isPending}
                        onClick={() => start.mutate({ resolution, captions, onVideoText, drawNow: true })}
                    >
                        {t('render.drawNow')}
                    </Button>
                ) : null}

                {!activeJob && generating ? (
                    <Alert>
                        <AlertDescription>{t('render.blockedGenerating')}</AlertDescription>
                    </Alert>
                ) : null}

                {!activeJob ? (
                    <RenderCostGate
                        label={t('render.start')}
                        pendingLabel={t('render.starting')}
                        pending={start.isPending}
                        // A generation run is still writing the composition: a job queued now is
                        // refused as COMPOSITION_CHANGED a moment later, which reads as a broken
                        // button rather than as "wait for the run".
                        disabled={!canEdit || !hasComposition || generating}
                        onConfirm={() => start.mutate({ resolution, captions, onVideoText })}
                    />
                ) : null}

                {start.error && !activeJob ? (
                    <Alert variant="destructive">
                        {/* The server says why a render cannot start, and its words are the only ones
                            a person can act on ("the uploaded voice-over needs speech analysis"), so
                            they win over the generic line. */}
                        <AlertDescription>
                            {start.error.message || t('render.error')}
                        </AlertDescription>
                    </Alert>
                ) : null}

                {job ? (
                    <div className="space-y-3 rounded-xl border border-border/60 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge variant={job.status === 'completed' ? 'default' : 'secondary'}>
                                {renderStatusLabel(t, job.status)}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                                {t('render.active', { status: renderStatusLabel(t, job.status) })}
                            </span>
                        </div>

                        {activeJob ? (
                            <>
                                <Progress value={job.progress.percent} aria-label={t('render.progress')} />
                                <p className="text-xs text-muted-foreground">
                                    {t('render.progress', {
                                        percent: formatters.number(job.progress.percent),
                                        // The stage arrives as a wire enum ("queued") until the
                                        // worker sets a real one, and a raw enum inside an Arabic
                                        // sentence reads as a bug to the person watching.
                                        stage: stageLabel(t, job.progress.stage),
                                    })}
                                </p>
                                {job.waiting ? (
                                    <Alert>
                                        <AlertDescription>
                                            {t(`render.waiting.${job.waiting.reason}`)}
                                        </AlertDescription>
                                    </Alert>
                                ) : null}
                                {job.progress.totalFrames > 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        {t('render.frames', {
                                            frame: formatters.number(job.progress.frame),
                                            total: formatters.number(job.progress.totalFrames),
                                        })}
                                    </p>
                                ) : null}
                                {job.etaSeconds !== null ? (
                                    <p className="text-xs text-muted-foreground">
                                        {t('render.eta', { seconds: formatters.number(job.etaSeconds) })}
                                    </p>
                                ) : null}
                                <p className="sr-only" role="status" aria-live="polite">
                                    {renderPollIntervalMs(job.status) !== false
                                        ? t('render.active', { status: renderStatusLabel(t, job.status) })
                                        : ''}
                                </p>
                                {canEdit && !job.cancelRequested ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-2"
                                        disabled={cancel.isPending}
                                        onClick={() => cancel.mutate(job.id)}
                                    >
                                        {cancel.isPending ? (
                                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                        ) : (
                                            <OctagonX className="size-4" aria-hidden="true" />
                                        )}
                                        {cancel.isPending ? t('render.cancelling') : t('render.cancel')}
                                    </Button>
                                ) : null}
                            </>
                        ) : null}

                        {job.status === 'completed' ? (
                            <div className="space-y-3">
                                <p className="text-sm">{t('render.completed')}</p>
                                {/* A finished video is the last place the user would look for a
                                    repeated photo, so the warning follows the ad here too. */}
                                <ImageDegradationNotice
                                    degradation={detail.advertisement.imageDegradation}
                                />
                                {/* Same reason: a finished video is where nobody looks for a
                                    caption that was never measured against the voice. */}
                                <CaptionsTimingNotice analysis={detail.advertisement.audioAnalysis} />
                                <FinalVideoPlayer
                                    id={id}
                                    mp4Url={job.output?.mp4Url ?? detail.advertisement.mp4Url}
                                />
                                <Button
                                    size="sm"
                                    disabled={download.isPending}
                                    onClick={() => download.mutate()}
                                >
                                    {download.isPending ? (
                                        <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Download className="me-2 size-4" aria-hidden="true" />
                                    )}
                                    {download.isPending ? t('render.downloading') : t('render.download')}
                                </Button>
                            </div>
                        ) : null}

                        {job.status === 'failed' ? (
                            <div className="space-y-3">
                                <Alert variant="destructive">
                                    <AlertTitle>{t(renderFailureReasonKey(job.error?.code))}</AlertTitle>
                                    <AlertDescription>
                                        <p>{t(renderFailureActionKey(job.error?.code))}</p>
                                        <p className="mt-1 text-xs opacity-80">
                                            {t('render.failureTechnical', {
                                                code: job.error?.code ?? '—',
                                                message: job.error?.message ?? '—',
                                            })}
                                        </p>
                                    </AlertDescription>
                                </Alert>
                                {canEdit ? (
                                    <RenderCostGate
                                        label={t('render.retry')}
                                        pendingLabel={t('render.retrying')}
                                        pending={retry.isPending}
                                        disabled={false}
                                        onConfirm={() => retry.mutate(job.id)}
                                    />
                                ) : null}
                            </div>
                        ) : null}

                        {job.status === 'cancelled' ? (
                            <div className="space-y-3">
                                <p className="text-sm text-muted-foreground">{t('render.cancelled')}</p>
                                {canEdit ? (
                                    <RenderCostGate
                                        label={t('render.retry')}
                                        pendingLabel={t('render.retrying')}
                                        pending={retry.isPending}
                                        disabled={false}
                                        onConfirm={() => retry.mutate(job.id)}
                                    />
                                ) : null}
                            </div>
                        ) : null}

                        {job.status === 'completed' && detail.advertisement.mp4Url ? (
                            <Badge variant="outline">{t('card.ready')}</Badge>
                        ) : null}
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">{t('render.noJob')}</p>
                )}
            </CardContent>
        </Card>
    );
}
