'use client';

import { useState } from 'react';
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
    const preparation = useProjectPreparation(projectId);
    const generateAnimation = useGenerateAnimationVideo(projectId);
    const resources = preparation.data?.resources ?? [];
    const packageReady = preparation.data?.contentPackageReady === true;

    const generate = async () => {
        if (!packageReady || generateAnimation.isPending) return;
        setFailure(null);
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
