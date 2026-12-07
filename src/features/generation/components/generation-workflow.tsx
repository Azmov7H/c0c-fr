'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, Clapperboard, Info, Loader2, RotateCcw } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

import { useGenerationRun } from '../hooks/use-generation-run';
import { useVoiceoverCapability } from '../hooks/use-voiceover-capability';
import {
    durationLabel,
    languageLabel,
    creationErrorExplanation,
    platformLabel,
    stepErrorDescription,
    stepLabel,
    styleLabel,
} from '../lib/labels';
import {
    GENERATION_DURATIONS,
    GENERATION_LANGUAGES,
    GENERATION_PLATFORMS,
    GENERATION_STEPS,
    GENERATION_STYLES,
    AD_VIDEO_STYLES,
    DEFAULT_AD_VIDEO_STYLE,
    speechLocaleFor,
    type VoiceMode,
    type GenerationPlatform,
    type RunStepView,
    type GenerationStyle,
    type AdVideoStyle,
} from '../types';
import { validateVoiceFile, type VoiceFileProblem } from '../lib/voice-file';
import { FinalizeVideo } from './finalize-video';
import { LiveRunView } from './live-run-view';

const DEFAULT_DURATION = 30;

/** The five inputs, then the workflow's own progress. Nothing else is asked. */
export function GenerationWorkflow() {
    const t = useTranslations('generation');
    const run = useGenerationRun();
    const capability = useVoiceoverCapability();

    const [projectName, setProjectName] = useState('');
    const [idea, setIdea] = useState('');
    const [platform, setPlatform] = useState<GenerationPlatform>('youtube');
    const [durationSec, setDurationSec] = useState<number | null>(DEFAULT_DURATION);
    const [language, setLanguage] = useState<string>('ar-EG');
    const [style, setStyle] = useState<GenerationStyle>('explainer');
    const [videoStyle, setVideoStyle] = useState<AdVideoStyle>(DEFAULT_AD_VIDEO_STYLE);
    const [captions, setCaptions] = useState(true);
    const [voiceMode, setVoiceMode] = useState<VoiceMode>('ai');
    const [voiceFile, setVoiceFile] = useState<File | null>(null);
    const [voiceProblem, setVoiceProblem] = useState<VoiceFileProblem | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const aiVoice = voiceMode === 'ai';

    const [startedWith, setStartedWith] = useState<{ platform: GenerationPlatform; language: string } | null>(null);
    const busy = run.phase === 'creating' || run.phase === 'running';
    // The language the user asked for is kept as-is. What we refuse is starting a
    // run whose voiceover step the deployment already told us cannot narrate it —
    // either because narration is off entirely (the D8 gate) or because this
    // language has no verified voice. While the answer is still loading, nothing
    // is blocked: the backend refuses safely on the step.
    const speechLocale = speechLocaleFor(language);
    const narrationOff = aiVoice && capability.status === 'ready' && !capability.enabled;
    const languageUnsupported =
        aiVoice && capability.status === 'ready' && capability.enabled && !capability.locales.includes(speechLocale);
    // Unknown is not the same as fine: until the deployment says narration works,
    // starting a run would spend the earlier steps on a failure we cannot rule out.
    const voiceoverBlocked =
        aiVoice &&
        (narrationOff || languageUnsupported || capability.status === 'loading' || capability.status === 'error');
    const uploadMissing = voiceMode === 'upload' && !voiceFile;
    const canSubmit = projectName.trim().length > 0 && !busy && !voiceoverBlocked && !uploadMissing;
    // An option stays in the list but cannot be chosen while this deployment has no
    // voice for it: the user sees what they asked for, labelled, instead of picking
    // it and being stopped afterwards.
    const optionUnavailable = (value: string): boolean =>
        aiVoice &&
        capability.status === 'ready' &&
        (!capability.enabled || !capability.locales.includes(speechLocaleFor(value)));
    // Only offered when narration is on and some other choice is actually covered.
    const switchTarget = languageUnsupported
        ? GENERATION_LANGUAGES.find(
              (candidate) => candidate !== language && capability.locales.includes(speechLocaleFor(candidate))
          )
        : undefined;
    const steps: RunStepView[] =
        run.progress?.steps ?? GENERATION_STEPS.map((step) => ({ step, status: 'pending' }));
    const failedStep = steps.find((entry) => entry.status === 'failed' && entry.error);
    const failure = failedStep?.error ? stepErrorDescription(t, failedStep.error, language) : null;

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!canSubmit) return;
        setStartedWith({ platform, language });
        await run.start({
            projectName: projectName.trim(),
            platform,
            durationSec,
            language,
            style,
            videoStyle,
            captions,
            ...(idea.trim() ? { idea: idea.trim() } : {}),
            ...(aiVoice ? {} : { voiceover: 'none' as const }),
        });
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

                <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{t('form.ideaLabel')}</span>
                    <Textarea
                        value={idea}
                        onChange={(event) => setIdea(event.target.value)}
                        placeholder={t('form.ideaPlaceholder')}
                        aria-label={t('form.ideaLabel')}
                        maxLength={2000}
                        rows={3}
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
                                <option key={value} value={value} disabled={optionUnavailable(value)}>
                                    {optionUnavailable(value)
                                        ? `${languageLabel(t, value)} — ${t('language.unavailable')}`
                                        : languageLabel(t, value)}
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

                <fieldset className="space-y-2" disabled={busy}>
                    <legend className="text-xs font-medium text-muted-foreground">{t('videoStyle.legend')}</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {AD_VIDEO_STYLES.map((option) => (
                            <label
                                key={option}
                                className={cn(
                                    'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-sm',
                                    videoStyle === option ? 'border-primary bg-primary/10' : 'border-input'
                                )}
                            >
                                <span className="flex items-center gap-2 font-medium">
                                    <input
                                        type="radio"
                                        name="video-style"
                                        value={option}
                                        checked={videoStyle === option}
                                        onChange={() => setVideoStyle(option)}
                                    />
                                    {t(`videoStyle.${option}.label`)}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {t(`videoStyle.${option}.hint`)}
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <label
                    className={cn(
                        'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm',
                        captions ? 'border-primary bg-primary/10' : 'border-input',
                        busy && 'opacity-60'
                    )}
                >
                    <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={captions}
                        disabled={busy}
                        onChange={(event) => setCaptions(event.target.checked)}
                    />
                    <span className="flex flex-col gap-1">
                        <span className="font-medium">{t('captions.label')}</span>
                        <span className="text-xs text-muted-foreground">{t('captions.hint')}</span>
                    </span>
                </label>

                <fieldset className="space-y-2" disabled={busy}>
                    <legend className="text-xs font-medium text-muted-foreground">{t('voiceMode.legend')}</legend>
                    <div className="flex flex-wrap gap-2">
                        {(['ai', 'upload', 'none'] as const).map((mode) => (
                            <label
                                key={mode}
                                className={cn(
                                    'flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm',
                                    voiceMode === mode ? 'border-primary bg-primary/10' : 'border-input'
                                )}
                            >
                                <input
                                    type="radio"
                                    name="voice-mode"
                                    value={mode}
                                    checked={voiceMode === mode}
                                    onChange={() => setVoiceMode(mode)}
                                />
                                {t(`voiceMode.${mode}`)}
                            </label>
                        ))}
                    </div>
                    {voiceMode === 'upload' ? (
                        <div className="space-y-1.5">
                            <input
                                ref={fileInput}
                                type="file"
                                accept=".mp3,.wav,.m4a,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/ogg"
                                aria-label={t('voiceMode.fileLabel')}
                                className="block w-full text-sm"
                                onChange={async (event) => {
                                    const file = event.target.files?.[0] ?? null;
                                    setVoiceProblem(null);
                                    setVoiceFile(null);
                                    if (!file) return;
                                    const result = await validateVoiceFile(file);
                                    if (result.problem) {
                                        setVoiceProblem(result.problem);
                                        if (fileInput.current) fileInput.current.value = '';
                                        return;
                                    }
                                    setVoiceFile(file);
                                }}
                            />
                            <p className="text-xs text-muted-foreground">{t('voiceMode.fileHint')}</p>
                            {voiceProblem ? (
                                <p role="alert" className="text-xs text-destructive">
                                    {t(`voiceMode.problem.${voiceProblem}`)}
                                </p>
                            ) : null}
                        </div>
                    ) : null}
                    {voiceMode === 'none' ? (
                        <p className="text-xs text-muted-foreground">{t('voiceMode.noneHint')}</p>
                    ) : null}
                </fieldset>

                {voiceoverBlocked ? (
                    <Alert role="status" className="bg-warning/10">
                        <Info className="size-4" aria-hidden="true" />
                        <AlertDescription className="space-y-2">
                            <p>
                                {narrationOff
                                    ? t('voiceover.disabledNotice')
                                    : capability.status === 'error'
                                      ? t('voiceover.capabilityUnknown')
                                      : languageUnsupported
                                        ? t('voiceover.dialectNotice', {
                                              language: languageLabel(t, language),
                                          })
                                        : t('voiceover.checkingNotice')}
                            </p>
                            {switchTarget ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setLanguage(switchTarget)}
                                    disabled={busy}
                                >
                                    {t('voiceover.useVerified', {
                                        language: languageLabel(t, switchTarget),
                                    })}
                                </Button>
                            ) : null}
                        </AlertDescription>
                    </Alert>
                ) : null}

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

            {run.phase !== 'idle' ? <LiveRunView progress={run.progress} phase={run.phase} /> : null}

            {run.phase === 'failed' ? (
                // One explanation, not two: a step that refused something (an
                // unverified dialect, a provider that is off) says what happened
                // in the reader's language, and the backend's own code stays
                // underneath as the technical reference.
                <Alert variant="destructive">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                    <AlertTitle>
                        {failedStep ? stepLabel(t, failedStep.step) : t('progress.titleFailed')}
                    </AlertTitle>
                    <AlertDescription className="space-y-2">
                        {/* The title carries the red; a full sentence of body copy
                            stays in the reader's text color so it is read, not shouted. */}
                        <p className="text-foreground">
                            {failure?.explanation ??
                                creationErrorExplanation(t, run.errorCode, startedWith ?? { platform, language }) ??
                                (run.errorCode ? t('errors.startFailed') : t('errors.runFailed'))}
                        </p>
                        {failure ? (
                            <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                                {failure.code}
                            </p>
                        ) : null}
                    </AlertDescription>
                </Alert>
            ) : null}

            {run.phase === 'ready' && run.progress ? <FinalizeVideo runId={run.progress.id} voiceFile={voiceMode === 'upload' ? voiceFile : null} /> : null}
        </div>
    );
}
