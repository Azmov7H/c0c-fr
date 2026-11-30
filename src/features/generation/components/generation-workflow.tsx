'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Clapperboard, Loader2, RotateCcw, X } from 'lucide-react';

import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

import { useGenerationRun } from '../hooks/use-generation-run';
import {
    durationLabel,
    languageLabel,
    platformLabel,
    runStatusLabel,
    stepLabel,
    stepStatusLabel,
    styleLabel,
} from '../lib/labels';
import {
    GENERATION_DURATIONS,
    GENERATION_LANGUAGES,
    GENERATION_PLATFORMS,
    GENERATION_STEPS,
    GENERATION_STYLES,
    type GenerationPlatform,
    type RunStepView,
    type GenerationStyle,
} from '../types';

const DEFAULT_DURATION = 30;

/** The five inputs, then the workflow's own progress. Nothing else is asked. */
export function GenerationWorkflow() {
    const t = useTranslations('generation');
    const run = useGenerationRun();

    const [projectName, setProjectName] = useState('');
    const [platform, setPlatform] = useState<GenerationPlatform>('youtube');
    const [durationSec, setDurationSec] = useState<number | null>(DEFAULT_DURATION);
    const [language, setLanguage] = useState<string>('ar-EG');
    const [style, setStyle] = useState<GenerationStyle>('explainer');

    const busy = run.phase === 'creating' || run.phase === 'running';
    const canSubmit = projectName.trim().length > 0 && !busy;
    const steps: RunStepView[] =
        run.progress?.steps ?? GENERATION_STEPS.map((step) => ({ step, status: 'pending' }));

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!canSubmit) return;
        await run.start({ projectName: projectName.trim(), platform, durationSec, language, style });
    };

    return (
        <div className="space-y-6">
            <PageHeader title={t('pageHeader.title')} description={t('pageHeader.description')} />

            <form onSubmit={submit} className="space-y-4 rounded-xl border border-border/60 bg-card/50 p-4">
                <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{t('form.nameLabel')}</span>
                    <Input
                        value={projectName}
                        onChange={(event) => setProjectName(event.target.value)}
                        placeholder={t('form.namePlaceholder')}
                        aria-label={t('form.nameLabel')}
                        maxLength={120}
                        disabled={busy}
                    />
                </label>

                <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-48 flex-1 space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">{t('form.platformLabel')}</span>
                        <select
                            value={platform}
                            onChange={(event) => setPlatform(event.target.value as GenerationPlatform)}
                            aria-label={t('form.platformLabel')}
                            disabled={busy}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                            {GENERATION_PLATFORMS.map((value) => (
                                <option key={value} value={value}>
                                    {platformLabel(t, value)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="min-w-40 flex-1 space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">{t('form.durationLabel')}</span>
                        <select
                            value={durationSec === null ? 'none' : String(durationSec)}
                            onChange={(event) =>
                                setDurationSec(event.target.value === 'none' ? null : Number(event.target.value))
                            }
                            aria-label={t('form.durationLabel')}
                            disabled={busy}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                            {GENERATION_DURATIONS.map((value) => (
                                <option key={value === null ? 'none' : value} value={value === null ? 'none' : value}>
                                    {durationLabel(t, value)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="min-w-40 flex-1 space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">{t('form.languageLabel')}</span>
                        <select
                            value={language}
                            onChange={(event) => setLanguage(event.target.value)}
                            aria-label={t('form.languageLabel')}
                            disabled={busy}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                            {GENERATION_LANGUAGES.map((value) => (
                                <option key={value} value={value}>
                                    {languageLabel(t, value)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="min-w-40 flex-1 space-y-1.5">
                        <span className="text-xs font-medium text-muted-foreground">{t('form.styleLabel')}</span>
                        <select
                            value={style}
                            onChange={(event) => setStyle(event.target.value as GenerationStyle)}
                            aria-label={t('form.styleLabel')}
                            disabled={busy}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        >
                            {GENERATION_STYLES.map((value) => (
                                <option key={value} value={value}>
                                    {styleLabel(t, value)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" className="h-11 gap-2" disabled={!canSubmit}>
                        {busy ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Clapperboard className="size-4" aria-hidden="true" />
                        )}
                        {busy ? t('form.submitting') : t('form.submit')}
                    </Button>
                    {run.phase !== 'idle' ? (
                        <Button type="button" variant="ghost" className="h-11 gap-2" onClick={run.reset}>
                            <RotateCcw className="size-4" aria-hidden="true" />
                            {t('form.restart')}
                        </Button>
                    ) : null}
                </div>
            </form>

            {run.phase !== 'idle' ? (
                <section className="space-y-4 rounded-xl border border-border/60 bg-card/50 p-4">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-sm font-medium">{t('progress.title')}</h2>
                        {run.progress ? (
                            <span className="text-xs text-muted-foreground">
                                {runStatusLabel(t, run.progress.status)}
                            </span>
                        ) : null}
                    </div>

                    <Progress value={run.progress?.progress ?? 0} aria-label={t('progress.title')} />
                    <span className="text-xs text-muted-foreground" aria-live="polite">
                        {t('progress.percent', { value: run.progress?.progress ?? 0 })}
                    </span>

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
                                    <span
                                        className="size-4 rounded-full border border-border"
                                        aria-hidden="true"
                                    />
                                )}
                                <span className={cn(entry.status === 'pending' && 'text-muted-foreground')}>
                                    {stepLabel(t, entry.step)}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {stepStatusLabel(t, entry.status)}
                                </span>
                                {entry.status === 'failed' && entry.error ? (
                                    // The backend's own code, shown as-is: a step that refuses
                                    // something (an unverified dialect, a provider that is off)
                                    // has to say which, not hide behind "the run failed".
                                    <span className="text-xs text-destructive" dir="ltr">
                                        {entry.error}
                                    </span>
                                ) : null}
                            </li>
                        ))}
                    </ol>

                    {run.phase === 'failed' ? (
                        <p className="text-sm text-destructive" role="alert">
                            {run.errorCode ? t('errors.startFailed') : t('errors.runFailed')}
                        </p>
                    ) : null}
                </section>
            ) : null}
        </div>
    );
}
