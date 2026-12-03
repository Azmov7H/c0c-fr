'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clapperboard, Loader2 } from 'lucide-react';

import { toApiError } from '@/lib/api-error';

import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/navigation';
import {
    useGenerateAnimationVideo,
    useProjectPreparation,
} from '@/features/advertisements/hooks/use-advertisements';

/**
 * A7 — the primary action is deliberately isolated from the workspace shell.
 * Readiness comes only from the backend-owned preparation document; one click
 * generates the composition and queues the separately metered render.
 */
export function GenerateAnimationVideoButton({ projectId }: { projectId: string }) {
    const router = useRouter();
    const t = useTranslations('advertisements');
    const tw = useTranslations('workspace');
    const [failure, setFailure] = useState<string | null>(null);
    const [startedAt, setStartedAt] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const tg = useTranslations('generation');
    const preparation = useProjectPreparation(projectId);
    const generateAnimation = useGenerateAnimationVideo(projectId);
    const resources = preparation.data?.resources ?? [];
    const packageReady = preparation.data?.contentPackageReady === true;

    const pending = generateAnimation.isPending;

    // A real clock, ticked while the request is in flight: the only honest signal the client has
    // for a call the server performs in one request.
    useEffect(() => {
        if (!pending) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [pending]);

    const elapsedSec = pending && startedAt ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0;

    /**
     * The steps are the preparation resources that actually exist plus the composition itself.
     * Nothing here is decorative: a step is ready because its resource is completed, and the
     * storyboard step is running because the composition request is in flight.
     */
    const stepKinds = ['context', 'images', 'script', 'voiceover'] as const;
    const stepStatus = (kind: (typeof stepKinds)[number]): 'ready' | 'failed' | 'queued' => {
        if (kind === 'context') return 'ready';
        const resource = resources.find((row) => row.kind === kind);
        if (!resource) return 'queued';
        if (resource.status === 'completed' || resource.status === 'skipped') return 'ready';
        if (resource.status === 'failed') return 'failed';
        return 'queued';
    };
    const steps: { key: string; label: string; status: 'ready' | 'failed' | 'queued' | 'running' }[] = [
        ...stepKinds.map((kind) => ({
            key: kind,
            label: tg(`steps.${kind}`),
            status: stepStatus(kind),
        })),
        {
            key: 'storyboard',
            label: tg('steps.storyboard'),
            status: pending ? 'running' : failure ? 'failed' : 'ready',
        },
    ];
    const readySteps = steps.filter((step) => step.status === 'ready').length;
    const percent = Math.round((readySteps / steps.length) * 100);

    const generate = async () => {
        if (!packageReady || generateAnimation.isPending) return;
        setFailure(null);
        setStartedAt(Date.now());
        try {
            const result = await generateAnimation.mutateAsync();
            router.push(`/advertisements/${result.detail.advertisement.id}`);
        } catch (error) {
            // The toast disappears in seconds. A generation that failed has to stay said on the
            // page, next to the button that can try again, or the user is left with a draft and
            // no explanation.
            setFailure(toApiError(error, t('toast.generateFailed')).message);
        }
    };

    let preparationState: string | null = null;
    if (preparation.isError) preparationState = t('workspace.preparationLoadFailed');
    else if (resources.some((resource) => resource.status === 'failed')) {
        preparationState = t('workspace.preparationFailed');
    } else if (
        packageReady &&
        resources.some((resource) => resource.errorCode === 'AI_VOICE_GATED')
    ) {
        preparationState = t('workspace.preparationGated');
    } else if (preparation.isLoading) preparationState = t('workspace.preparationLoading');
    else if (!packageReady) preparationState = t('workspace.preparationPending');

    const stateRole =
        preparation.isError || preparationState === t('workspace.preparationFailed')
            ? 'alert'
            : 'status';

    return (
        <>
            <Button
                className="h-11"
                aria-describedby={preparationState ? 'generate-preparation-state' : undefined}
                disabled={!packageReady || preparation.isLoading || generateAnimation.isPending}
                onClick={() => void generate()}
            >
                {generateAnimation.isPending ? (
                    <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                ) : (
                    <Clapperboard className="me-2 size-4" aria-hidden="true" />
                )}
                {generateAnimation.isPending ? t('workspace.generating') : t('workspace.generate')}
            </Button>
            {pending ? (
                <div
                    className="mt-2 w-full max-w-md space-y-2 rounded-lg border p-3 text-xs"
                    role="status"
                    aria-live="polite"
                >
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{tg('progress.title')}</span>
                        <span className="text-muted-foreground tabular-nums">{elapsedSec}s</span>
                    </div>
                    <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                        aria-valuetext={tg('progress.percent', { value: percent })}
                    >
                        <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{ width: `${percent}%` }}
                        />
                    </div>
                    <ul className="flex flex-wrap gap-x-3 gap-y-1">
                        {steps.map((step) => (
                            <li key={step.key} className="flex items-center gap-1">
                                {step.status === 'running' ? (
                                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                                ) : null}
                                <span
                                    className={
                                        step.status === 'ready'
                                            ? 'text-muted-foreground'
                                            : step.status === 'failed'
                                              ? 'text-destructive'
                                              : ''
                                    }
                                >
                                    {step.label}
                                </span>
                                <span className="text-muted-foreground">
                                    {tg(`status.${step.status === 'running' ? 'running' : step.status}`)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {failure ? (
                <span
                    id="generate-failure"
                    className="flex max-w-72 flex-wrap items-center gap-2 text-xs text-destructive"
                    role="alert"
                >
                    {failure}
                    <Button
                        type="button"
                        variant="outline"
                        className="h-8 px-2 text-xs"
                        disabled={generateAnimation.isPending}
                        onClick={() => void generate()}
                    >
                        {tw('shell.retry')}
                    </Button>
                </span>
            ) : null}
            {preparationState ? (
                <span
                    id="generate-preparation-state"
                    className="max-w-40 text-xs text-muted-foreground"
                    role={stateRole}
                >
                    {preparationState}
                </span>
            ) : null}
        </>
    );
}
