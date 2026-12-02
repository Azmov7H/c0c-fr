'use client';

import { useMutation } from '@tanstack/react-query';
import { Loader2, Video } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RenderPanel } from '@/features/advertisements/components/render-panel';
import { useAdvertisement } from '@/features/advertisements/hooks/use-advertisements';
import { toApiError } from '@/lib/api-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { audioService } from '@/features/audio/services/audio.service';
import { uploadAudioFile } from '@/features/audio/lib/upload-audio-file';
import { advertisementsService } from '@/features/advertisements/services/advertisements.service';

import { readAudioDuration } from '../lib/voice-file';
import { generationService } from '../services/generation.service';

/**
 * After a run is ready: prepare the project and video draft, then hand over to the existing render panel.
 * Preparing never renders. The render panel keeps its own start button, resolution choice, price/entitlement
 * gate, status and download, so a render only starts when the user presses it there.
 */
export function FinalizeVideo({ runId, voiceFile = null }: { runId: string; voiceFile?: File | null }) {
    const t = useTranslations('generation');
    const finalize = useMutation({
        mutationFn: async () => {
            const result = await generationService.finalize(runId);
            // The user's own narration: the project exists only now, so upload the file and attach it to the draft.
            // finalize is safe to repeat, so a failed upload can be retried with the same button.
            if (voiceFile) {
                const durationSeconds = await readAudioDuration(voiceFile);
                const payload = await uploadAudioFile({
                    projectId: result.projectId,
                    file: voiceFile,
                    assetType: 'narration',
                });
                const asset = await audioService.uploadAudio({
                    ...payload,
                    ...(durationSeconds ? { durationSeconds } : {}),
                });
                await advertisementsService.setVoice(result.advertisementId, 'existing', asset.id);
            }
            return result;
        },
    });
    const advertisementId = finalize.data?.advertisementId ?? '';
    const detail = useAdvertisement(advertisementId);
    const code = finalize.error ? toApiError(finalize.error, '').code : null;

    if (finalize.data) {
        if (detail.data) return <RenderPanel detail={detail.data} canEdit />;
        return (
            <Card>
                <CardContent className="pt-6 text-sm text-muted-foreground" role="status">
                    {detail.isError ? t('finalize.loadError') : t('finalize.loading')}
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Video className="size-5" aria-hidden="true" />
                    {t('finalize.title')}
                </CardTitle>
                <CardDescription>{t('finalize.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
                {finalize.error ? (
                    <Alert variant="destructive">
                        <AlertDescription>
                            {code === 'RUN_NOT_READY'
                                ? t('finalize.notReady')
                                : code === 'RUN_FINALIZE_IN_PROGRESS'
                                  ? t('finalize.inProgress')
                                  : t('finalize.error')}
                        </AlertDescription>
                    </Alert>
                ) : null}
                <Button className="h-10 gap-2" disabled={finalize.isPending} onClick={() => finalize.mutate()}>
                    {finalize.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                    {finalize.isPending ? t('finalize.preparing') : t('finalize.prepare')}
                </Button>
            </CardContent>
        </Card>
    );
}
