'use client';

import { useTranslations } from 'next-intl';
import { Check, ImageIcon, Loader2, Mic, PenLine, X } from 'lucide-react';

import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

import type { GenerationPhase } from '../hooks/use-generation-run';
import { runStatusLabel, stepLabel, stepStatusLabel } from '../lib/labels';
import { GENERATION_STEPS, type RunProgress, type RunStepView } from '../types';

/**
 * The live view of a run: the stages as they light up, the script as it is
 * written, and the scene photos as they are picked. Everything here is what the
 * backend has already produced — nothing is simulated, so an empty panel means
 * that step has not produced anything yet.
 */
export function LiveRunView({ progress, phase }: { progress: RunProgress | null; phase: GenerationPhase }) {
    const t = useTranslations('generation');
    const steps: RunStepView[] =
        progress?.steps ?? GENERATION_STEPS.map((step) => ({ step, status: 'pending' }));
    const script = progress?.live?.script ?? [];
    const scriptText = progress?.live?.scriptText ?? '';
    const images = progress?.live?.images ?? [];
    const audio = progress?.live?.audio;
    const working = phase === 'creating' || phase === 'running';
    const scriptRunning = steps.some((entry) => entry.step === 'script' && entry.status === 'running');
    const imagesRunning = steps.some((entry) => entry.step === 'images' && entry.status === 'running');
    const audioRunning = steps.some((entry) => entry.step === 'voiceover' && entry.status === 'running');

    return (
        <section className="space-y-4 rounded-xl border border-border/60 bg-card/50 p-4">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium">
                    {phase === 'failed' ? t('progress.titleFailed') : t('progress.title')}
                </h2>
                {progress ? (
                    <span className="text-xs text-muted-foreground">{runStatusLabel(t, progress.status)}</span>
                ) : null}
            </div>

            <Progress value={progress?.progress ?? 0} aria-label={t('progress.title')} />
            <span className="text-xs text-muted-foreground" aria-live="polite">
                {t('progress.percent', { value: progress?.progress ?? 0 })}
            </span>

            <div className="grid gap-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
                <ol className="space-y-2">
                    {steps.map((entry) => (
                        <li key={entry.step} className="flex items-center gap-2 text-sm">
                            {entry.status === 'done' ? (
                                <Check className="size-4 text-success" aria-hidden="true" />
                            ) : entry.status === 'failed' ? (
                                <X className="size-4 text-destructive" aria-hidden="true" />
                            ) : entry.status === 'running' ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <span className="size-4 rounded-full border border-border" aria-hidden="true" />
                            )}
                            <span className={cn(entry.status === 'pending' && 'text-muted-foreground')}>
                                {stepLabel(t, entry.step)}
                            </span>
                            <span className="text-xs text-muted-foreground">{stepStatusLabel(t, entry.status)}</span>
                        </li>
                    ))}
                </ol>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <PenLine className="size-3.5" aria-hidden="true" />
                            {t('live.scriptTitle')}
                        </h3>
                        {!script.length && scriptText ? (
                            <p className="text-sm leading-relaxed" aria-live="polite">
                                {scriptText}
                                {working ? (
                                    <span
                                        className="ms-0.5 inline-block h-4 w-px animate-pulse bg-foreground align-middle"
                                        aria-hidden="true"
                                    />
                                ) : null}
                            </p>
                        ) : script.length ? (
                            <ol className="space-y-2">
                                {script.map((section, index) => (
                                    <li key={section.id} className="space-y-0.5">
                                        <p className="text-xs font-medium text-muted-foreground">{section.label}</p>
                                        <p className="text-sm leading-relaxed">
                                            {section.narration}
                                            {working && index === script.length - 1 ? (
                                                <span
                                                    className="ms-0.5 inline-block h-4 w-px animate-pulse bg-foreground align-middle"
                                                    aria-hidden="true"
                                                />
                                            ) : null}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {scriptRunning ? t('live.writing') : t('live.waiting')}
                            </p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <ImageIcon className="size-3.5" aria-hidden="true" />
                            {t('live.imagesTitle')}
                        </h3>
                        {images.length ? (
                            <ul className="flex flex-wrap gap-2">
                                {images.map((image, index) => (
                                    <li key={image.id || image.url}>
                                        {/* eslint-disable-next-line @next/next/no-img-element -- provider-hosted photo, no loader */}
                                        <img
                                            src={image.url}
                                            alt={image.alt || t('live.sceneAlt', { index: index + 1 })}
                                            loading="lazy"
                                            className="h-16 w-24 rounded-md border border-border/60 object-cover"
                                        />
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {imagesRunning ? t('live.imagesPicking') : t('live.imagesWaiting')}
                            </p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <h3 className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <Mic className="size-3.5" aria-hidden="true" />
                            {t('live.audioTitle')}
                        </h3>
                        {audio && audio.ready > 0 ? (
                            <div className="space-y-2">
                                <p className="text-xs text-muted-foreground" aria-live="polite">
                                    {audio.parts > 0
                                        ? t('live.audioParts', { ready: audio.ready, parts: audio.parts })
                                        : t('live.audioPartsUnknown', { ready: audio.ready })}
                                </p>
                                {audio.lastUrl ? (
                                    <audio
                                        controls
                                        src={audio.lastUrl}
                                        aria-label={t('live.audioTitle')}
                                        className="w-full max-w-sm"
                                    />
                                ) : null}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {audioRunning ? t('live.audioWorking') : t('live.audioWaiting')}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
