import { config } from '@/config';
import apiClient, { type ApiEnvelope } from '@/services/api-client';

import type {
    AdvertisementDetail,
    AdvertisementLanguage,
    AdvertisementList,
    AdvertisementsQuery,
    GenerateAnimationVideoResult,
    GenerateVideoResult,
    PreparationResourceKind,
    ProjectPreparationState,
    ProjectVideoState,
    RenderJob,
    RenderStartResult,
    SetVoiceSource,
    VideoPreview,
} from '../types';
import type { AdVideoStyle } from '@/features/generation/types';

/**
 * Frontend seam for the authoritative `/api/v1/advertisements/*` and
 * `/api/v1/projects/:id/video/*` routes. Paths deliberately omit `/api/v1`:
 * the Next rewrite in `next.config.ts` adds it when proxying to the API.
 */
/**
 * The body of a successful envelope, or the caller's fallback.
 *
 * A response that carries no body at all - a refused request the transport answered without one,
 * a 204, a proxy's empty reply - used to throw "Cannot read properties of undefined (reading
 * 'data')" here, which is what a person saw when their render allowance was spent: a crash at the
 * exact moment they needed one clear sentence. An absent envelope is now the same as an absent
 * field, and the caller's own error path speaks.
 */
const unwrap = <T>(envelope: ApiEnvelope<T> | null | undefined, fallback: T): T =>
    envelope?.data ?? fallback;

/**
 * Only capability-verified fields are sent. Gender/style are intentionally
 * absent; the server re-validates locale, dialect and voice against its live
 * provider snapshot.
 */
export interface VoiceoverGenerationRequest {
    language?: 'ar' | 'en';
    locale?: string;
    dialect?: string;
    voiceId?: string;
    scriptVersion?: number;
    retrySegmentId?: string;
    /** Narration speed multiplier, 0.7 (slower) to 1.3 (faster); omitted means 1. */
    speed?: number;
}

const idempotencyKey = (operation: string): string => {
    const random =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${operation}-${random}`;
};

/** Prefer the RFC 5987 name; fall back to the ASCII header, then a safe name. */
const downloadFilename = (disposition: string): string => {
    const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition)?.[1];
    if (encoded) {
        try {
            return decodeURIComponent(encoded.trim().replace(/^"|"$/g, ''));
        } catch {
            // Fall through to the plain filename.
        }
    }
    const plain = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
    return plain?.trim() || 'advertisement.mp4';
};

export const advertisementsService = {
    downloadUrl: (id: string): string =>
        `${config.apiUrl}/advertisements/${encodeURIComponent(id)}/download`,

    /**
     * Authenticated MP4 fetch: a bare link cannot refresh an expired session.
     *
     * The timeout is the API client's default only for JSON; a rendered MP4 is streamed through the
     * API from the CDN and a minute-long video takes tens of seconds, so the 30 s default aborted a
     * download that was working.
     */
    download: async (id: string): Promise<{ blob: Blob; filename: string }> => {
        const response = await apiClient.get<Blob>(
            `/advertisements/${encodeURIComponent(id)}/download`,
            { responseType: 'blob', timeout: 180_000 }
        );
        return {
            blob: response.data,
            filename: downloadFilename(response.headers.get('content-disposition') ?? ''),
        };
    },

    /**
     * The route answers either the whole AdvertisementDetail (video exists) or
     * `{ initialized: false, projectId }`. Callers read `detail`, so the two
     * shapes are normalized here: reading the raw body left `detail` undefined
     * on every project that had a video, which blanked the Audio and Preview
     * destinations for exactly the projects that were furthest along.
     */
    getProjectVideo: async (projectId: string): Promise<ProjectVideoState> => {
        const response = await apiClient.get<
            ApiEnvelope<AdvertisementDetail | { initialized?: boolean; projectId?: string }>
        >(`/projects/${projectId}/video`);
        const data = response.data?.data;
        if (!data || !('advertisement' in data) || !data.advertisement) {
            return { initialized: false, projectId };
        }
        return { initialized: true, projectId, detail: data as AdvertisementDetail };
    },

    /**
     * Explicit preparation start — after #133 this is the ONLY path that
     * queues the pipeline and spends generation units. Project creation alone
     * queues nothing.
     */
    startProjectPreparation: async (projectId: string): Promise<ProjectPreparationState> => {
        const response = await apiClient.post<ApiEnvelope<ProjectPreparationState>>(
            `/projects/${projectId}/preparation`
        );
        return unwrap(response.data, null as unknown as ProjectPreparationState);
    },

    /** Backend-owned preparation state — one durable document per project. */
    getProjectPreparation: async (projectId: string): Promise<ProjectPreparationState> => {
        const response = await apiClient.get<ApiEnvelope<ProjectPreparationState>>(
            `/projects/${projectId}/preparation`
        );
        return unwrap(response.data, null as unknown as ProjectPreparationState);
    },

    retryPreparationResource: async (
        projectId: string,
        kind: PreparationResourceKind
    ): Promise<ProjectPreparationState> => {
        const response = await apiClient.post<ApiEnvelope<ProjectPreparationState>>(
            `/projects/${projectId}/preparation/${kind}/retry`
        );
        return unwrap(response.data, null as unknown as ProjectPreparationState);
    },

    initializeProjectVideo: async (projectId: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/projects/${projectId}/video/initialize`
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    list: async (params?: AdvertisementsQuery): Promise<AdvertisementList> => {
        const response = await apiClient.get<ApiEnvelope<AdvertisementList>>('/advertisements', {
            params: {
                page: params?.page,
                limit: params?.limit,
                status: params?.status || undefined,
                search: params?.search?.trim() || undefined,
            },
        });
        return unwrap(response.data, { items: [], total: 0 });
    },

    getById: async (id: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.get<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}`
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    remove: async (id: string): Promise<void> => {
        await apiClient.delete(`/advertisements/${id}`);
    },

    confirmLanguage: async (id: string, language: AdvertisementLanguage): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/language`,
            { language }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    analyzeAudio: async (id: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/analyze-audio`,
            {}
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    /**
     * The markers the user placed on their own narration. The audio asset owns them, so this goes to
     * the audio endpoint rather than the advertisement one.
     */
    saveNarrationSpans: async (audioId: string, spans: { start: number; end: number }[]): Promise<void> => {
        await apiClient.patch(`/audio/${audioId}`, { speechSpans: spans });
    },

    generate: async (id: string, targetDurationSec?: number): Promise<GenerateVideoResult> => {
        const response = await apiClient.post<ApiEnvelope<GenerateVideoResult>>(
            `/advertisements/${id}/video/generate`,
            targetDurationSec ? { targetDurationSec } : {},
            { headers: { 'Idempotency-Key': idempotencyKey('ads-generate') } }
        );
        return unwrap(response.data, null as unknown as GenerateVideoResult);
    },

    /**
     * One user action, two explicitly metered server decisions: composition
     * generation from the prepared package, then the existing render route.
     */
    generateAnimationVideo: async (
        projectId: string,
        targetDurationSec?: number
    ): Promise<GenerateAnimationVideoResult> => {
        const response = await apiClient.post<ApiEnvelope<GenerateAnimationVideoResult>>(
            `/projects/${projectId}/video/generate-animation`,
            targetDurationSec ? { targetDurationSec } : {},
            {
                headers: { 'Idempotency-Key': idempotencyKey('ads-animation') },
                // The composition runs inside the request and the server allows 300s. The 30s
                // default aborted the call while the server was still working, so the user got a
                // dead button and a draft with nothing in it.
                timeout: 300_000,
            }
        );
        const generated = unwrap(
            response.data,
            null as unknown as GenerateAnimationVideoResult
        );
        const render = await advertisementsService.startRender(
            generated.detail.advertisement.id
        );
        return { ...generated, render };
    },

    getComposition: async (id: string): Promise<{
        composition: AdvertisementDetail['composition'];
        validationIssues: Array<{ sceneId: string; message: string }>;
        voiceLanguageMismatch: string | null;
        renderStale: boolean;
    }> => {
        const response = await apiClient.get<
            ApiEnvelope<{
                composition: AdvertisementDetail['composition'];
                validationIssues: Array<{ sceneId: string; message: string }>;
                voiceLanguageMismatch: string | null;
                renderStale: boolean;
            }>
        >(`/advertisements/${id}/video/composition`);
        return unwrap(response.data, {
            composition: null,
            validationIssues: [],
            voiceLanguageMismatch: null,
            renderStale: false,
        });
    },

    getPreview: async (id: string): Promise<VideoPreview> => {
        const response = await apiClient.get<ApiEnvelope<VideoPreview>>(
            `/advertisements/${id}/video/preview`
        );
        return unwrap(response.data, { html: '', durationSec: 0, sandbox: '' });
    },

    regenerateScene: async (id: string, sceneId: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/scenes/${encodeURIComponent(sceneId)}/regenerate`,
            {},
            { headers: { 'Idempotency-Key': idempotencyKey('ads-scene') } }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    /** Re-run the image step: new scene photos for the same script, same voice, same scenes. */
    regenerateImages: async (id: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/images/regenerate`,
            {}
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    editScene: async (
        id: string,
        sceneId: string,
        patch: { headline?: string; imageId?: string }
    ): Promise<AdvertisementDetail> => {
        const response = await apiClient.patch<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/scenes/${encodeURIComponent(sceneId)}`,
            patch
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    setVoice: async (id: string, source: SetVoiceSource, audioId?: string): Promise<AdvertisementDetail> => {
        const response = await apiClient.patch<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/voice`,
            { source, ...(audioId ? { audioId } : {}) }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    generateVoice: async (
        id: string,
        options: VoiceoverGenerationRequest = {}
    ): Promise<AdvertisementDetail> => {
        const response = await apiClient.post<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/voice/generate`,
            options,
            { headers: { 'Idempotency-Key': idempotencyKey('ads-voice') } }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    startRender: async (
        id: string,
        resolution: '720p' | '1080p' = '720p',
        captions = true,
        onVideoText = false,
        drawNow = false
    ): Promise<RenderStartResult> => {
        const response = await apiClient.post<ApiEnvelope<RenderStartResult>>(
            `/advertisements/${id}/render`,
            // Both text layers are named on every render: the server records the on-video choice on
            // the ad, so the preview and the next render agree with what the user picked here.
            {
                resolution,
                aspectRatio: '16:9',
                ...(captions ? {} : { captions: false }),
                onVideoText,
                // Only when the person asked to skip a running measurement; absent otherwise, so the
                // server's default wait is what a plain Start render gets.
                ...(drawNow ? { drawNow: true } : {}),
            },
            { headers: { 'Idempotency-Key': idempotencyKey('ads-render') } }
        );
        return unwrap(response.data, null as unknown as RenderStartResult);
    },

    /**
     * The display face the drawn video uses. 'default' clears the choice on the server, so choosing
     * it is the same stored state as never having chosen, and a plan drawn for another face is
     * dropped there so the next render draws this one.
     */
    setTypeface: async (id: string, typeface: 'default' | 'tajawal'): Promise<AdvertisementDetail> => {
        const response = await apiClient.patch<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/typeface`,
            { typeface }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    /**
     * The style the ad is drawn in. The three are different documents, not a label: images draws the
     * photograph composition, animation the drawn scenes on their own ground, hybrid the drawn scenes
     * with the ad's photographs behind the story beats.
     */
    setVideoStyle: async (id: string, videoStyle: AdVideoStyle): Promise<AdvertisementDetail> => {
        const response = await apiClient.patch<ApiEnvelope<AdvertisementDetail>>(
            `/advertisements/${id}/video/style`,
            { videoStyle }
        );
        return unwrap(response.data, null as unknown as AdvertisementDetail);
    },

    listRenderJobs: async (id: string): Promise<RenderJob[]> => {
        const response = await apiClient.get<ApiEnvelope<RenderJob[]>>(
            `/advertisements/${id}/render-jobs`
        );
        return unwrap(response.data, []);
    },

    getRenderJob: async (id: string, jobId: string): Promise<RenderJob> => {
        const response = await apiClient.get<ApiEnvelope<RenderJob>>(
            `/advertisements/${id}/render-jobs/${jobId}`
        );
        return unwrap(response.data, null as unknown as RenderJob);
    },

    cancelRender: async (id: string, jobId: string): Promise<RenderJob> => {
        const response = await apiClient.post<ApiEnvelope<RenderJob>>(
            `/advertisements/${id}/render-jobs/${jobId}/cancel`
        );
        return unwrap(response.data, null as unknown as RenderJob);
    },

    retryRender: async (id: string, jobId: string): Promise<RenderStartResult> => {
        const response = await apiClient.post<ApiEnvelope<RenderStartResult>>(
            `/advertisements/${id}/render-jobs/${jobId}/retry`,
            {},
            { headers: { 'Idempotency-Key': idempotencyKey('ads-retry') } }
        );
        return unwrap(response.data, null as unknown as RenderStartResult);
    },
};
