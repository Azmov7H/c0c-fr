'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from '@/lib/toast';

import { toApiError } from '@/lib/api-error';
import { audioKeys } from '@/features/audio/hooks/use-audio';
import { mediaKeys } from '@/features/media/hooks/use-media';
import { scriptsKeys } from '@/features/scripts/hooks/use-scripts';
import { seoKeys } from '@/features/seo/hooks/use-seo';
import { projectsService } from '@/features/projects/services/projects.service';
import {
    advertisementsService,
    type VoiceoverGenerationRequest,
} from '../services/advertisements.service';
import type { AdVideoStyle } from '@/features/generation/types';
import { advertisementKeys } from '../lib/query-keys';
import {
    alignmentPollIntervalMs,
    pollIntervalAfterError,
    renderJobListPollInterval,
    renderPollIntervalMs,
} from '../lib/render-status';
import type {
    AdvertisementDetail,
    AdvertisementsQuery,
    PreparationResourceKind,
    SetVoiceSource,
} from '../types';

export { advertisementKeys };

const cacheDetail = (
    queryClient: ReturnType<typeof useQueryClient>,
    detail: AdvertisementDetail
): void => {
    queryClient.setQueryData(advertisementKeys.detail(detail.advertisement.id), detail);
    queryClient.setQueryData(
        advertisementKeys.projectVideo(detail.advertisement.projectId),
        detail
    );
};

/** Voice changes move the narration asset and therefore every timed surface. */
const invalidateVoiceAssets = (
    queryClient: ReturnType<typeof useQueryClient>,
    detail: AdvertisementDetail
): void => {
    const id = detail.advertisement.id;
    void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
    void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
    void queryClient.invalidateQueries({ queryKey: audioKeys.list(detail.advertisement.projectId) });
};

/** A preparation event can change any canonical asset behind the workspace. */
const invalidatePreparationAssets = (
    queryClient: ReturnType<typeof useQueryClient>,
    projectId: string
): void => {
    void queryClient.invalidateQueries({ queryKey: advertisementKeys.preparation(projectId) });
    void queryClient.invalidateQueries({ queryKey: scriptsKeys.list(projectId) });
    void queryClient.invalidateQueries({ queryKey: audioKeys.list(projectId) });
    void queryClient.invalidateQueries({ queryKey: seoKeys.project(projectId) });
    void queryClient.invalidateQueries({ queryKey: mediaKeys.list(projectId) });
};

export function useAdvertisements(query?: AdvertisementsQuery) {
    return useQuery({
        queryKey: advertisementKeys.list(query),
        queryFn: () => advertisementsService.list(query),
        placeholderData: keepPreviousData,
    });
}

export function useAdvertisement(id: string) {
    return useQuery({
        queryKey: advertisementKeys.detail(id),
        queryFn: () => advertisementsService.getById(id),
        enabled: !!id,
        // The measuring stage reads the alignment job from this detail, so the page has to follow
        // it while it runs and stop as soon as it is done, failed, or absent.
        refetchInterval: (query) =>
            alignmentPollIntervalMs(
                (query.state.data as { advertisement?: { alignment?: { status: 'queued' | 'running' | 'done' | 'failed' } | null } } | undefined)
                    ?.advertisement?.alignment
            ),
    });
}

export function useProjectVideo(projectId: string) {
    return useQuery({
        queryKey: advertisementKeys.projectVideo(projectId),
        queryFn: () => advertisementsService.getProjectVideo(projectId),
        enabled: !!projectId,
    });
}

/**
 * Voice options are provider-owned. With D8 disabled the backend returns empty
 * arrays, so no language/dialect/voice/gender/style control may render.
 */
export function useVoiceoverOptions() {
    return useQuery({
        queryKey: ['projects', 'configuration-options'],
        queryFn: () => projectsService.getConfigurationOptions(),
        staleTime: 5 * 60_000,
    });
}

export function useProjectPreparation(projectId: string) {
    return useQuery({
        queryKey: advertisementKeys.preparation(projectId),
        queryFn: () => advertisementsService.getProjectPreparation(projectId),
        enabled: !!projectId,
        // The worker emits preparation:updated; polling only covers a missed
        // socket while work can still change. Terminal failed/skipped packages
        // stay quiet until the user retries a resource.
        refetchInterval: (query) =>
            // A pending-but-never-started package (#133: no autostart) is
            // static — only actual work in flight earns polling.
            query.state.data?.resources?.some((resource) =>
                ['queued', 'processing'].includes(resource.status)
            )
                ? 5_000
                : false,
    });
}

export function useStartPreparation(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: () => advertisementsService.startProjectPreparation(projectId),
        onSuccess: () => invalidatePreparationAssets(queryClient, projectId),
        onError: (error) => toast.error(toApiError(error, t('toast.generateFailed')).message),
    });
}

export function useRetryPreparationResource(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (kind: PreparationResourceKind) =>
            advertisementsService.retryPreparationResource(projectId, kind),
        onSuccess: () => invalidatePreparationAssets(queryClient, projectId),
        onError: (error) => toast.error(toApiError(error, t('toast.generateFailed')).message),
    });
}

export function useInitializeProjectVideo() {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (projectId: string) => advertisementsService.initializeProjectVideo(projectId),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.lists() });
        },
        onError: (error) => toast.error(toApiError(error, t('detail.loadError')).message),
    });
}

export function useRemoveAdvertisement() {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (id: string) => advertisementsService.remove(id),
        onSuccess: () => {
            toast.success(t('toast.archived'));
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.all });
        },
        onError: (error) => toast.error(toApiError(error, t('toast.archiveFailed')).message),
    });
}

export function useConfirmLanguage(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (language: 'ar' | 'en') => advertisementsService.confirmLanguage(id, language),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            toast.success(t('toast.languageSaved'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.languageFailed')).message),
    });
}

export function useAnalyzeAudio(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: () => advertisementsService.analyzeAudio(id),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            toast.success(t('toast.audioAnalyzed'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.audioFailed')).message),
    });
}

export function useSaveNarrationSpans(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (input: { audioId: string; spans: { start: number; end: number }[] }) =>
            advertisementsService.saveNarrationSpans(input.audioId, input.spans),
        onSuccess: () => {
            // The markers live on the audio asset, and the panel reads them through the
            // advertisement, so the detail is what has to be refetched.
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
        },
        onError: (error) => toast.error(toApiError(error, t('toast.spansFailed')).message),
    });
}

export function useGenerateVideo(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (targetDurationSec?: number) => advertisementsService.generate(id, targetDurationSec),
        onSuccess: (result) => {
            cacheDetail(queryClient, result.detail);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
            toast.success(t('toast.generated'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.generateFailed')).message),
    });
}

export function useGenerateAnimationVideo(projectId: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (targetDurationSec?: number) =>
            advertisementsService.generateAnimationVideo(projectId, targetDurationSec),
        onSuccess: (result) => {
            const id = result.detail.advertisement.id;
            cacheDetail(queryClient, result.detail);
            invalidatePreparationAssets(queryClient, projectId);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.projectVideo(projectId) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.lists() });
            toast.success(t('toast.animationGenerated'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.generateFailed')).message),
    });
}

export function useComposition(id: string, enabled = true) {
    return useQuery({
        queryKey: advertisementKeys.composition(id),
        queryFn: () => advertisementsService.getComposition(id),
        enabled: !!id && enabled,
    });
}

export function useVideoPreview(id: string, enabled = true) {
    return useQuery({
        queryKey: advertisementKeys.preview(id),
        queryFn: () => advertisementsService.getPreview(id),
        enabled: !!id && enabled,
        retry: false,
    });
}

export function useRegenerateScene(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (sceneId: string) => advertisementsService.regenerateScene(id, sceneId),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
            toast.success(t('toast.sceneRegenerated'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.sceneFailed')).message),
    });
}

export function useRegenerateImages(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: () => advertisementsService.regenerateImages(id),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
            toast.success(t('toast.imagesRegenerated'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.imagesFailed')).message),
    });
}

export function useEditScene(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: ({ sceneId, patch }: { sceneId: string; patch: { headline?: string; imageId?: string } }) =>
            advertisementsService.editScene(id, sceneId, patch),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.composition(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.preview(id) });
            toast.success(t('toast.sceneUpdated'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.sceneFailed')).message),
    });
}

export function useSetVoice(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: ({ source, audioId }: { source: SetVoiceSource; audioId?: string }) =>
            advertisementsService.setVoice(id, source, audioId),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            invalidateVoiceAssets(queryClient, detail);
            toast.success(t('toast.voiceSaved'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.voiceFailed')).message),
    });
}

export function useGenerateVoice(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (options: VoiceoverGenerationRequest = {}) =>
            advertisementsService.generateVoice(id, options),
        onSuccess: (detail) => {
            cacheDetail(queryClient, detail);
            invalidateVoiceAssets(queryClient, detail);
        },
    });
}

export function useRenderJobs(id: string, enabled = true) {
    return useQuery({
        queryKey: advertisementKeys.renderJobs(id),
        queryFn: () => advertisementsService.listRenderJobs(id),
        enabled: !!id && enabled,
        // Sockets are an optimisation. When a render event is missed (or Socket.IO
        // is unavailable), the list still follows the active job over HTTP and
        // stops as soon as every job reaches a terminal state.
        refetchInterval: (query) =>
            pollIntervalAfterError(query.state.status, renderJobListPollInterval(query.state.data ?? [])),
        // Coming back to a tab must re-read, not trust the snapshot from before it was hidden.
        refetchOnWindowFocus: 'always',
        staleTime: 0,
    });
}

export function useRenderJob(id: string, jobId?: string) {
    return useQuery({
        queryKey: advertisementKeys.renderJob(id, jobId ?? ''),
        queryFn: () => advertisementsService.getRenderJob(id, jobId!),
        enabled: !!id && !!jobId,
        refetchInterval: (query) =>
            pollIntervalAfterError(query.state.status, renderPollIntervalMs(query.state.data?.status)),
        refetchOnWindowFocus: 'always',
        staleTime: 0,
    });
}

export function useStartRender(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (options?: {
            resolution?: '720p' | '1080p';
            captions?: boolean;
            onVideoText?: boolean;
            /** Skip waiting for a measurement that is running and draw with the estimate. */
            drawNow?: boolean;
        }) =>
            advertisementsService.startRender(
                id,
                options?.resolution,
                options?.captions,
                options?.onVideoText,
                options?.drawNow === true
            ),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
            toast.success(t('toast.renderQueued'));
        },
        onError: (error) => toast.error(toApiError(error, t('toast.renderFailed')).message),
    });
}

export function useSetTypeface(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (typeface: 'default' | 'tajawal') =>
            advertisementsService.setTypeface(id, typeface),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
        },
        onError: (error) => toast.error(toApiError(error, t('toast.typefaceFailed')).message),
    });
}

export function useSetVideoStyle(id: string) {
    const queryClient = useQueryClient();
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: (videoStyle: AdVideoStyle) => advertisementsService.setVideoStyle(id, videoStyle),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
        },
        onError: (error) => toast.error(toApiError(error, t('toast.styleFailed')).message),
    });
}

export function useCancelRender(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (jobId: string) => advertisementsService.cancelRender(id, jobId),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
        },
    });
}

export function useRetryRender(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (jobId: string) => advertisementsService.retryRender(id, jobId),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.renderJobs(id) });
            void queryClient.invalidateQueries({ queryKey: advertisementKeys.detail(id) });
        },
    });
}

/** A8: download through the API client so 401 refresh/retry still applies. */
export function useDownloadRender(id: string) {
    const t = useTranslations('advertisements');
    return useMutation({
        mutationFn: async () => {
            const { blob, filename } = await advertisementsService.download(id);
            const url = URL.createObjectURL(blob);
            try {
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = filename;
                document.body.append(anchor);
                anchor.click();
                anchor.remove();
            } finally {
                URL.revokeObjectURL(url);
            }
        },
        onError: (error) =>
            toast.error(toApiError(error, t('render.downloadFailed')).message),
    });
}
