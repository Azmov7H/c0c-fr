'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clapperboard, Loader2, Sparkles, WandSparkles, ImagePlus } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { useUrlLocale } from '@/i18n/locale';
import { getFormatters } from '@/lib/format';
import { toApiError } from '@/lib/api-error';
import { generateBlockedReasonKey } from '../lib/composition-generate-state';
import { isCreditError, isQuotaError } from '@/features/billing/lib/generation-error';

import {
    useComposition,
    useEditScene,
    useGenerateVideo,
    useRegenerateImages,
    useRegenerateScene,
    useVideoPreview,
} from '../hooks/use-advertisements';
import type { AdvertisementDetail, AdvertisementImage } from '../types';
import { CreativeDirectionPanel } from './creative-direction-panel';
import { GateError } from './gate-error';
import { CompositionFallbackNotice } from './composition-fallback-notice';
import { ImageDegradationNotice } from './image-degradation-notice';
import { PreviewPlayer } from './preview-player';

function SceneHeadlineEditor({
    sceneId,
    headline,
    direction,
    editScene,
}: {
    sceneId: string;
    headline: string;
    direction: string;
    editScene: ReturnType<typeof useEditScene>;
}) {
    const t = useTranslations('advertisements');
    const [value, setValue] = useState(headline);
    const pendingHere = editScene.isPending && editScene.variables?.sceneId === sceneId;
    const dirty = value.trim().length > 0 && value.trim() !== headline.trim();
    return (
        <div className="flex items-center gap-2 pt-1">
            <Input
                dir={direction}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder={t('composition.headlinePlaceholder')}
                aria-label={t('composition.editHeadline')}
                className="h-8 text-sm"
                maxLength={120}
                disabled={editScene.isPending}
            />
            <Button
                variant="outline"
                size="sm"
                disabled={!dirty || editScene.isPending}
                onClick={() => editScene.mutate({ sceneId, patch: { headline: value.trim() } })}
            >
                {pendingHere ? t('composition.savingHeadline') : t('composition.saveHeadline')}
            </Button>
        </div>
    );
}

type PanelScene = NonNullable<AdvertisementDetail['composition']>['scenes'][number];

/**
 * The photo this scene shows, and why it was chosen: the query it came from and its relevance
 * score. Absent on ads made before the record kept it, which is why it renders nothing.
 */
function SceneImageSource({ scene, images }: { scene: PanelScene; images: AdvertisementImage[] }) {
    const t = useTranslations('advertisements');
    const imageRef = scene.layers.find((layer) => layer.type === 'image')?.assetRef;
    const image = imageRef ? images.find((candidate) => candidate.id === imageRef) : undefined;
    if (!image?.query) return null;
    return (
        <p className="text-xs text-muted-foreground">
            {t('composition.imageSource', { query: image.query, score: image.score ?? 0 })}
        </p>
    );
}

interface CompositionPanelProps {
    detail: AdvertisementDetail;
    canEdit: boolean;
    compact?: boolean;
}

export function CompositionPanel({ detail, canEdit, compact = false }: CompositionPanelProps) {
    const t = useTranslations('advertisements');
    const locale = useUrlLocale();
    const formatters = getFormatters(locale);
    const id = detail.advertisement.id;
    const hasComposition = Boolean(detail.composition);
    const generate = useGenerateVideo(id);
    const regenerate = useRegenerateScene(id);
    const regenerateImages = useRegenerateImages(id);
    const editScene = useEditScene(id);
    const compositionQuery = useComposition(id, hasComposition);
    const previewQuery = useVideoPreview(id, hasComposition);

    const composition = compositionQuery.data?.composition ?? detail.composition;
    const issues = compositionQuery.data?.validationIssues ?? composition?.validationIssues ?? [];
    const voiceMismatch = compositionQuery.data?.voiceLanguageMismatch ?? null;
    const canGenerate = canEdit && Boolean(detail.script);
    // A disabled button with no reason leaves the person guessing whether the platform is broken.
    // What the drawn plan intends, in one line: a person should be able to see a plan that draws
    // nine kinetic scenes before paying a render to find out.
    const scenesPlanSummary = (() => {
        const plan = detail.advertisement.scenesPlan;
        if (!plan || plan.sceneCount === 0) return null;
        const counts = new Map<string, number>();
        for (const scene of plan.scenes) {
            const kinds = scene.components.length > 0 ? scene.components : ['nothing'];
            for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
        }
        const kinds = [...counts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([kind, n]) => `${kind} ${n}`)
            .join(' · ');
        return { count: plan.sceneCount, kinds };
    })();
    const blockedReasonKey = generateBlockedReasonKey({
        canEdit,
        hasScript: Boolean(detail.script),
        generating: generate.isPending,
        regeneratingImages: regenerateImages.isPending,
    });

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader className={compact ? 'pb-3' : undefined}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <Clapperboard className="size-5" aria-hidden="true" />
                                {t('composition.title')}
                            </CardTitle>
                            <CardDescription>{t('composition.description')}</CardDescription>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                variant="outline"
                                className="h-10"
                                disabled={!canGenerate || regenerateImages.isPending}
                                onClick={() => regenerateImages.mutate()}
                            >
                                {regenerateImages.isPending ? (
                                    <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <ImagePlus className="me-2 size-4" aria-hidden="true" />
                                )}
                                {regenerateImages.isPending
                                    ? t('composition.regeneratingImages')
                                    : t('composition.regenerateImages')}
                            </Button>
                            <Button
                                className="h-10"
                                disabled={!canGenerate || generate.isPending}
                                onClick={() => generate.mutate()}
                            >
                                {generate.isPending ? (
                                    <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Sparkles className="me-2 size-4" aria-hidden="true" />
                                )}
                                {generate.isPending ? t('composition.generating') : t('composition.generate')}
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-3">
                    <ImageDegradationNotice
                        degradation={detail.advertisement.imageDegradation}
                    />
                    <CompositionFallbackNotice
                        reason={detail.advertisement.motionFallbackReason}
                        generatedBy={detail.advertisement.motionGeneratedBy}
                    />
                    {scenesPlanSummary ? (
                        <p className="text-sm text-muted-foreground" role="status">
                            {t('composition.scenesPlanSummary', {
                                count: scenesPlanSummary.count,
                                kinds: scenesPlanSummary.kinds,
                            })}
                        </p>
                    ) : null}
                    {blockedReasonKey ? (
                        <p className="text-sm text-muted-foreground" role="status">
                            {t(blockedReasonKey)}
                        </p>
                    ) : null}

                    <GateError error={generate.error} feature="ads.motion.generate" />
                    {generate.error && !isQuotaError(generate.error) && !isCreditError(generate.error) ? (
                        <Alert>
                            <AlertDescription>
                                {toApiError(generate.error, t('composition.generateTimedOut')).message}
                            </AlertDescription>
                        </Alert>
                    ) : null}

                    {compositionQuery.error ? (
                        <Alert variant="destructive">
                            <AlertDescription>
                                {toApiError(compositionQuery.error, t('composition.loadFailed')).message}
                            </AlertDescription>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-2 gap-2"
                                onClick={() => void compositionQuery.refetch()}
                            >
                                {t('composition.retry')}
                            </Button>
                        </Alert>
                    ) : null}

                    {compositionQuery.isLoading && !composition ? (
                        <p className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
                            {t('composition.loading')}
                        </p>
                    ) : null}

                    {composition ? (
                        <>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <Badge variant="secondary">
                                    {t('composition.scenes', { count: formatters.number(composition.scenes.length) })}
                                </Badge>
                                <span>
                                    {t('composition.duration', {
                                        seconds: formatters.number(composition.totalDurationSec),
                                    })}
                                </span>
                                <Badge variant="outline">
                                    {composition.generatedBy === 'ai'
                                        ? t('composition.generatedAi')
                                        : t('composition.generatedFallback')}
                                </Badge>
                            </div>

                            <ul className="space-y-3">
                                {composition.scenes.map((scene, index) => (
                                    <li key={scene.sceneId} className="rounded-xl border border-border/60 p-4">
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="min-w-0 space-y-1">
                                                <p className="text-sm font-semibold">
                                                    {t('composition.scene', {
                                                        number: formatters.number(index + 1),
                                                    })}
                                                </p>
                                                <p dir={scene.direction} className="text-sm text-muted-foreground">
                                                    {scene.intent}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {scene.layers.map((layer) => layer.type).join(' · ')}
                                                </p>
                                                <SceneImageSource scene={scene} images={detail.images} />
                                                {canEdit &&
                                                scene.layers.some((layer) => layer.type === 'text' && layer.role === 'headline') ? (
                                                    <SceneHeadlineEditor
                                                        key={scene.layers.find(
                                                            (layer) => layer.type === 'text' && layer.role === 'headline'
                                                        )?.text ?? scene.sceneId}
                                                        sceneId={scene.sceneId}
                                                        headline={
                                                            scene.layers.find(
                                                                (layer) => layer.type === 'text' && layer.role === 'headline'
                                                            )?.text ?? ''
                                                        }
                                                        direction={scene.direction}
                                                        editScene={editScene}
                                                    />
                                                ) : null}
                                                {scene.directionNotes ? (
                                                    <div className="space-y-1 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                                                        <p>
                                                            <span className="font-medium">
                                                                {t('creativeDirection.visualFocus')}:
                                                            </span>{' '}
                                                            <bdi dir={scene.direction}>
                                                                {scene.directionNotes.visualFocus}
                                                            </bdi>
                                                        </p>
                                                        <p>
                                                            <span className="font-medium">
                                                                {t('creativeDirection.narrationRelationship')}:
                                                            </span>{' '}
                                                            <bdi dir={scene.direction}>
                                                                {scene.directionNotes.narrationRelationship}
                                                            </bdi>
                                                        </p>
                                                        <p>
                                                            <span className="font-medium">
                                                                {t('creativeDirection.sfxCue')}:
                                                            </span>{' '}
                                                            <bdi dir={scene.direction}>
                                                                {scene.directionNotes.sfxCue}
                                                            </bdi>
                                                        </p>
                                                    </div>
                                                ) : null}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Badge variant="outline">
                                                    {t('composition.duration', {
                                                        seconds: formatters.number(scene.durationSec),
                                                    })}
                                                </Badge>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    className="gap-2"
                                                    disabled={
                                                        !canEdit ||
                                                        regenerate.isPending ||
                                                        regenerate.variables === scene.sceneId
                                                    }
                                                    onClick={() => regenerate.mutate(scene.sceneId)}
                                                >
                                                    <WandSparkles className="size-4" aria-hidden="true" />
                                                    {t('composition.regenerate')}
                                                </Button>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                            <GateError error={regenerate.error} feature="ads.motion.scene.regen" />
                        </>
                    ) : (
                        <p className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
                            {t('composition.empty')}
                        </p>
                    )}
                </CardContent>
            </Card>

            {composition ? (
                <CreativeDirectionPanel
                    direction={composition.creativeDirection}
                    contentDirection={composition.direction}
                />
            ) : null}

            {composition ? (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg">{t('composition.previewTitle')}</CardTitle>
                        <CardDescription>{t('composition.previewDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {previewQuery.error ? (
                            <Alert variant="destructive">
                                <AlertDescription>
                                    {toApiError(previewQuery.error, t('composition.previewFailed')).message}
                                </AlertDescription>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-2 gap-2"
                                    onClick={() => void previewQuery.refetch()}
                                >
                                    {t('composition.retry')}
                                </Button>
                            </Alert>
                        ) : (
                            <PreviewPlayer preview={previewQuery.data} />
                        )}
                    </CardContent>
                </Card>
            ) : null}

            {issues.length > 0 || voiceMismatch ? (
                <Alert variant="destructive">
                    <AlertTitle>{t('composition.validationTitle')}</AlertTitle>
                    <AlertDescription className="space-y-1">
                        {issues.map((issue) => (
                            <p key={`${issue.sceneId}-${issue.message}`}>
                                {t('composition.validationIssue', {
                                    message: issue.message,
                                    sceneId: issue.sceneId,
                                })}
                            </p>
                        ))}
                        {voiceMismatch ? <p>{t('composition.voiceMismatch')}</p> : null}
                    </AlertDescription>
                </Alert>
            ) : null}
        </div>
    );
}
