export type AdvertisementLanguage = 'ar' | 'en';
export type AdvertisementDirection = 'ltr' | 'rtl';

export type AdvertisementStatus =
    | 'draft'
    | 'ready'
    | 'rendering'
    | 'completed'
    | 'failed'
    | 'archived';

export type RenderJobStatus =
    | 'queued'
    | 'rendering'
    | 'processing-audio'
    | 'finalizing'
    | 'completed'
    | 'failed'
    | 'cancelled';

export type VoiceSource = 'existing' | 'generated' | 'none';
/** PATCH may not generate; generated narration uses the priced POST route. */
export type SetVoiceSource = Exclude<VoiceSource, 'generated'>;

export interface AdvertisementSummary {
    id: string;
    projectId: string;
    projectTitle: string;
    status: AdvertisementStatus;
    contentLanguage: AdvertisementLanguage;
    direction: AdvertisementDirection;
    motionVersion: number;
    hasComposition: boolean;
    durationSec: number | null;
    posterUrl: string | null;
    mp4Url: string | null;
    latestRenderJobId: string | null;
    updatedAt: string;
}

export interface AdvertisementList {
    items: AdvertisementSummary[];
    total: number;
}

/**
 * The narration's measurement as the panel needs it: whether one is still coming, how far it has
 * got, and the named reason when it failed. Null when the ad has no measurement at all.
 */
export interface AlignmentJobView {
    status: 'queued' | 'running' | 'done' | 'failed';
    progress: {
        done: number;
        windows: number;
        elapsedMs: number;
        audioSec?: number;
        failedWindows?: number;
    } | null;
    failure: { code: string; message: string } | null;
    audioAssetId: string;
    startedAt: string | null;
    finishedAt: string | null;
}

export interface AdvertisementRecord {
    id: string;
    projectId: string;
    status: AdvertisementStatus;
    aspectRatio: '16:9';
    contentLanguage: AdvertisementLanguage;
    direction: AdvertisementDirection;
    typographyProfile: string;
    /** Saved when the run was created: the render panel starts from it. Absent on older records means on. */
    captions?: boolean;
    /**
     * Draw the words over the picture. Absent on older records means off: the caption band is the
     * text layer. Saved on the ad, so the render panel starts from the choice the user made.
     */
    onVideoText?: boolean;
    languageSource: 'content-detected' | 'user-confirmed';
    languageConfidence: number;
    languageConfirmed: boolean;
    voiceSource: VoiceSource;
    voiceLanguage: string | null;
    voiceover: VoiceoverRecord | null;
    audioAssetId: string | null;
    audioAnalysis: AudioAnalysis | null;
    /** The measurement job behind audioAnalysis. Absent on older records and on ads with no narration. */
    alignment?: AlignmentJobView | null;
    motionVersion: number;
    compositionHash: string | null;
    motionGeneratedBy: 'ai' | 'fallback' | null;
    /** A generation run is still writing this composition, so a queued render would be refused. */
    generating?: boolean;
    motionFallbackReason: string | null;
    /**
     * Set when the current photo set is a degraded one: a repeated photo, a scene searched with
     * the project topic instead of a scene query, or a scene whose photo never matched. Absent or
     * null means the set was chosen cleanly.
     */
    imageDegradation: ImageDegradation | null;
    /** The animation style chosen in the creation form. The panel shows it, it cannot change it. */
    videoStyle: 'images' | 'animation' | 'hybrid';
    /** The display face the drawn video uses. 'default' is the engine's own face, today's look. */
    typeface: 'default' | 'tajawal';
    /**
     * The drawn plan, read-only: what each scene intends to draw. Null when there is no plan.
     * Exposed so a person can judge a plan before spending a render on it.
     */
    scenesPlan: {
        sceneCount: number;
        scenePaths: string[];
        scenes: Array<{
            id: string;
            section: string | null;
            start: number | null;
            end: number | null;
            components: string[];
        }>;
    } | null;
    renderStale: boolean;
    /**
     * Which builder actually drew the last finished render, and why it is not the style the ad chose
     * when it is not. Null before the first render, and on every render made before this field existed.
     */
    drawnWith: 'motion' | 'scenes' | null;
    drawFallbackReason: string | null;
    latestRenderJobId: string | null;
    posterUrl: string | null;
    mp4Url: string | null;
    lastRenderedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ImageDegradation {
    reasons: string[];
    repeatedPhoto: boolean;
    topicFallbackScenes: number[];
    weakScenes: number[];
}

export interface AudioSegment {
    sceneId: string;
    text: string;
    startSec: number;
    endSec: number;
    confidence: number;
    timingPrecision: 'word' | 'segment' | 'scene';
}

export interface AudioAnalysis {
    totalDurationSec: number;
    durationSource: 'probe' | 'fallback';
    segments: AudioSegment[];
    wordTimings?: unknown[];
    /** How the word times were produced. Absent when the narration was never measured. */
    wordTimingSource?: 'measured' | 'measured-alignment' | null;
}

export interface VoiceoverSegment {
    id: string;
    index: number;
    text: string;
    charStart: number;
    charEnd: number;
    sha256: string;
    status: 'pending' | 'completed' | 'failed';
    fileUrl?: string;
    publicId?: string;
    durationSec?: number;
    attempts: number;
    error?: string;
}

export interface VoiceoverRecord {
    projectId: string;
    advertisementId: string;
    scriptId?: string;
    scriptVersion?: number;
    scriptHash: string;
    language: string;
    locale: string;
    dialect?: string;
    voiceId: string;
    provider: string;
    model: string;
    format: string;
    sampleRateHz: number;
    durationSec: number;
    fileUrl: string;
    publicId: string;
    status: 'pending' | 'partial' | 'completed' | 'failed';
    segments: VoiceoverSegment[];
    error?: string;
    createdAt: string;
    updatedAt: string;
}

export interface MotionKeyframe {
    t: number;
    property: 'opacity' | 'x' | 'y' | 'scale' | 'rotation';
    value: number;
    easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
}

export interface MotionLayer {
    id: string;
    type: 'background' | 'image' | 'text' | 'shape' | 'line';
    z: number;
    text?: string;
    role?: 'headline' | 'body' | 'label' | 'caption' | 'badge';
    assetRef?: string;
    assetUrl?: string;
    assetAlt?: string;
    shape?: 'circle' | 'rounded' | 'line' | 'blob';
    position: { x: number; y: number; width: number; height: number };
    style?: {
        color?: string;
        background?: string;
        fontSize?: number;
        fontWeight?: 400 | 500 | 600 | 700 | 800;
        borderRadius?: number;
        opacity?: number;
    };
    transform?: { x: number; y: number; scale: number; rotation: number; opacity: number };
    entrance: 'none' | 'fade' | 'rise' | 'slide-start' | 'slide-end' | 'scale' | 'blur';
    exit: 'none' | 'fade' | 'sink' | 'slide-start' | 'slide-end' | 'scale' | 'blur';
    emphasis: 'none' | 'pulse' | 'float' | 'ken-burns';
    keyframes: MotionKeyframe[];
}

export interface SceneDirectionNotes {
    visualFocus: string;
    narrationRelationship: string;
    sfxCue: string;
}

export interface CreativeDirection {
    version: string;
    visualIdentity: string;
    palette: { colors: string[]; rationale: string };
    typography: {
        profile: 'latin' | 'arabic' | 'mixed';
        treatment: 'precision' | 'guided' | 'editorial';
        rationale: string;
    };
    composition: {
        structure: string;
        backgrounds: string;
        pacing: string;
        animationLanguage: string;
    };
    transitions: {
        primary: 'cut' | 'fade' | 'dissolve' | 'slide' | 'zoom';
        rationale: string;
    };
    narrationRelationship: string;
    sfxPlacement: Array<{
        sceneId: string;
        source: 'voiceover' | 'music' | 'sfx';
        cue: string;
        placement: string;
    }>;
    finalInstructions: string;
    generatedBy: 'ai' | 'fallback';
    fallbackReason?: string;
}

export interface MotionScene {
    sceneId: string;
    sourceSectionId: string;
    intent: string;
    durationSec: number;
    language: AdvertisementLanguage;
    direction: AdvertisementDirection;
    layers: MotionLayer[];
    transitionIn: { type: 'cut' | 'fade' | 'dissolve' | 'slide' | 'zoom'; durationSec: number };
    transitionOut: { type: 'cut' | 'fade' | 'dissolve' | 'slide' | 'zoom'; durationSec: number };
    directionNotes?: SceneDirectionNotes;
}

export interface MotionComposition {
    schemaVersion: string;
    presetLibraryVersion: string;
    promptVersion: string;
    seed: string;
    contentLanguage: AdvertisementLanguage;
    direction: AdvertisementDirection;
    audioAnalysisRef?: { totalDurationSec: number; durationSource: 'probe' | 'fallback' };
    creativeDirection?: CreativeDirection;
    scenes: MotionScene[];
    totalDurationSec: number;
    generatedBy: 'ai' | 'fallback';
    validationIssues?: Array<{ sceneId: string; message: string }>;
}

export interface RenderJobConfig {
    resolution: '720p' | '1080p';
    fps: number;
    aspectRatio: '16:9';
    width: number;
    height: number;
    compositionHash: string;
    watermark: boolean;
}

/** Set only while a render is queued and nothing has started it yet. */
export interface RenderJobWaiting {
    for: 'render-worker';
    reason: 'dispatch-off' | 'dispatch-failed';
    message: string;
}

export interface RenderJob {
    id: string;
    advertisementId: string;
    projectId: string;
    status: RenderJobStatus;
    /** Who the queued render is waiting for, with the reason. Null once it is running. */
    waiting?: RenderJobWaiting | null;
    config: RenderJobConfig;
    progress: {
        percent: number;
        stage: string;
        frame: number;
        totalFrames: number;
    };
    attempt: number;
    maxAttempts: number;
    output: {
        mp4Url?: string;
        posterUrl?: string;
        sizeBytes?: number;
        durationSec?: number;
        width?: number;
        height?: number;
        fps?: number;
        verification?: {
            source: 'cloudinary';
            codec: string;
            localSha256: string;
            remoteSha256: string;
            finalUrl: string;
            frameSamples: Array<{ timeSec: number; sha256: string }>;
            remoteBytes: number;
        };
    } | null;
    error: { code?: string; message?: string; retryable?: boolean } | null;
    cancelRequested: boolean;
    quotaReserved: boolean;
    etaSeconds: number | null;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
    failedAt: string | null;
    cancelledAt: string | null;
    downloadUrl: string | null;
}

export interface RenderStartResult {
    job: RenderJob;
    reused: boolean;
    advertisementId: string;
    projectId: string;
}

export interface AdvertisementPlan {
    maxDurationSec: number;
    resolution: '720p' | '1080p';
    fps: number;
    concurrency: number;
    watermark: boolean;
    aspectRatio: '16:9';
}

export interface AdvertisementImage {
    id: string;
    url: string;
    alt: string;
    /** The search query that found the photo, when the record kept one. */
    query?: string;
    /** How many of the scene's subject words the photo carries. */
    score?: number;
}

export interface AdvertisementDetail {
    advertisement: AdvertisementRecord;
    project: {
        id: string;
        title: string;
        description: string | null;
        idea: string;
        platform: string;
        tone: string;
        status: string;
        contentFormat: string | null;
        durationSeconds: number | null;
        language: string | null;
    };
    script: { id: string; sections: unknown[]; updatedAt: string } | null;
    images: AdvertisementImage[];
    audio: {
        id: string;
        fileUrl: string;
        durationSeconds: number | null;
        /** The markers the user placed on their own recording; null until they edit them. */
        speechSpans?: { start: number; end: number }[] | null;
        format: string | null;
        source: string | null;
    } | null;
    renderJobs: RenderJob[];
    plan: AdvertisementPlan;
    composition: MotionComposition | null;
    language: {
        contentLanguage: AdvertisementLanguage;
        direction: AdvertisementDirection;
        typographyProfile: string;
        source: string;
        confidence: number;
        confirmed: boolean;
        ambiguous: boolean;
    };
}

export interface ProjectVideoState {
    initialized: boolean;
    projectId?: string;
    detail?: AdvertisementDetail;
}

/** Backend-owned content preparation contract. The client never derives this. */
export type PreparationResourceKind =
    | 'script'
    | 'voiceover'
    | 'music'
    | 'images'
    | 'sfx'
    | 'seo';

export type PreparationResourceStatus =
    | 'pending'
    | 'queued'
    | 'processing'
    | 'completed'
    | 'failed'
    | 'skipped';

export interface PreparationResource {
    kind: PreparationResourceKind;
    label:
        | 'Script'
        | 'Voiceover/TTS'
        | 'Video Soundtrack/background music'
        | 'Images/visual assets'
        | 'SFX'
        | 'SEO';
    status: PreparationResourceStatus;
    dependsOn: PreparationResourceKind[];
    attempts: number;
    errorCode?: string;
    errorMessage?: string;
    resultIds: string[];
    resultUrl?: string;
}

export interface ProjectPreparationState {
    id: string;
    projectId: string;
    userId: string;
    status: 'pending' | 'queued' | 'processing' | 'completed' | 'failed';
    context: {
        title: string;
        idea: string;
        language: string;
        direction: 'ltr' | 'rtl';
        generatedAt: string;
        [key: string]: unknown;
    };
    contentPackageReady: boolean;
    progress: { percent: number; completed: number; total: number };
    resources: PreparationResource[];
    lastError?: string;
    updatedAt: string;
}

export interface AnimationArtifacts {
    scriptId?: string;
    imageIds?: string[];
    voiceoverId?: string;
    musicId?: string;
    sfxId?: string;
    seoId?: string;
}

export interface GenerateAnimationVideoResult extends GenerateVideoResult {
    preparation: ProjectPreparationState;
    artifacts: AnimationArtifacts;
    render: RenderStartResult;
}

export interface VideoPreview {
    html: string;
    durationSec: number;
    sandbox: string;
}

export interface GenerateVideoResult {
    detail: AdvertisementDetail;
    generatedBy: 'ai' | 'fallback';
    fallbackReason?: string;
}

export interface AdvertisementsQuery {
    page?: number;
    limit?: number;
    status?: AdvertisementStatus | '';
    search?: string;
}
