'use client';

import { useTranslations } from 'next-intl';
import { Clapperboard, Loader2 } from 'lucide-react';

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
    const preparation = useProjectPreparation(projectId);
    const generateAnimation = useGenerateAnimationVideo(projectId);
    const resources = preparation.data?.resources ?? [];
    const packageReady = preparation.data?.contentPackageReady === true;

    const generate = async () => {
        if (!packageReady || generateAnimation.isPending) return;
        const result = await generateAnimation.mutateAsync();
        router.push(`/advertisements/${result.detail.advertisement.id}`);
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
