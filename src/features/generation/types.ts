export const GENERATION_PLATFORMS = [
    'youtube',
    'tiktok',
    'instagram',
    'facebook',
    'x',
    'linkedin',
    'other',
] as const;
export type GenerationPlatform = (typeof GENERATION_PLATFORMS)[number];

export const GENERATION_STYLES = ['explainer', 'promo', 'story', 'minimal', 'energetic'] as const;
export type GenerationStyle = (typeof GENERATION_STYLES)[number];

export const GENERATION_LANGUAGES = ['ar-EG', 'ar', 'en'] as const;
export type GenerationLanguage = (typeof GENERATION_LANGUAGES)[number];

/** Duration choices in seconds; `null` means no limit. */
/**
 * The speech locale each choice asks the provider for.
 *
 * The frontend does not decide what the provider can say: the backend's
 * `GET /projects/configuration-options` reports `speech.enabled` (the D8 gate)
 * and the locales it has verified. This map only translates the user's choice
 * into the locale to look up. Egyptian maps to `ar-EG` — never to `ar-XA` — so
 * an unverified dialect is refused by name instead of narrated in MSA.
 */
export const SPEECH_LOCALE_BY_LANGUAGE: Record<string, string> = {
    'ar-EG': 'ar-EG',
    ar: 'ar-XA',
    en: 'en-US',
};

export function speechLocaleFor(language: string): string {
    return SPEECH_LOCALE_BY_LANGUAGE[language] ?? language;
}

export const GENERATION_DURATIONS = [15, 30, 60, 90, 180, null] as const;
export type GenerationDuration = (typeof GENERATION_DURATIONS)[number];

/** The five inputs the user gives. Everything else is decided by the platform. */
/**
 * What the render draws. `images` is the composition engine every existing project uses; the other
 * two are the scenes engine, and the API falls back to the composition when a scenes project cannot
 * be built, so the choice can never leave a generation with nothing to render.
 */
export type AdVideoStyle = 'images' | 'animation' | 'hybrid';

export const AD_VIDEO_STYLES: readonly AdVideoStyle[] = ['images', 'animation', 'hybrid'] as const;

export const DEFAULT_AD_VIDEO_STYLE: AdVideoStyle = 'images';

export interface GenerationInput {
    projectName: string;
    /** Optional: the user's own words about the project, so hours, phone and prices they state are kept. */
    idea?: string;
    platform: GenerationPlatform;
    durationSec: number | null;
    language: string;
    style: GenerationStyle;
    /** Omitted or 'ai': synthesize a voiceover. 'none': a silent video (also used while an uploaded file is attached after preparing). */
    voiceover?: 'ai' | 'none';
    /** Omitted means `images`, which is what every project rendered before the choice existed. */
    videoStyle?: AdVideoStyle;
    /** Burn captions into the video. Omitted means on, which is what every project rendered before. */
    captions?: boolean;
}

/** What the user chose for the voiceover. */
export type VoiceMode = 'ai' | 'upload' | 'none';

/** Upload limits for a user's own narration. */
export const VOICE_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;
export const VOICE_UPLOAD_MAX_SECONDS = 15 * 60;
export const VOICE_UPLOAD_EXTENSIONS = ['mp3', 'wav', 'm4a', 'ogg'] as const;

export const GENERATION_STEPS = [
    'context',
    'script',
    'images',
    'voiceover',
    'sfx',
    'storyboard',
] as const;
export type GenerationStep = (typeof GENERATION_STEPS)[number];

export type StepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';
export type RunStatus = 'queued' | 'running' | 'ready' | 'failed';

export interface RunStepView {
    step: string;
    status: StepStatus | string;
    error?: string;
}

/** One script section as the run writes it. */
export interface LiveScriptSection {
    id: string;
    label: string;
    narration: string;
    onScreen?: string;
}

/** One scene image as the run picks it. */
export interface LiveImage {
    id: string;
    url: string;
    alt: string;
}

/** What the run has produced so far, while it is still working. */
export interface RunLive {
    script?: LiveScriptSection[];
    /** The narration written so far, while the writer call is still streaming. */
    scriptText?: string;
    images?: LiveImage[];
    /** Narration parts as they land; `parts` is 0 while the total is not known yet. */
    audio?: LiveAudio;
}

/** Narration as it is recorded: how many parts are stored, and the newest one to play. */
export interface LiveAudio {
    parts: number;
    ready: number;
    lastUrl?: string;
    lastSeconds?: number;
}

/** Secret-free progress view returned by the run endpoints. */
export interface RunProgress {
    id: string;
    status: RunStatus;
    progress: number;
    steps: RunStepView[];
    canGenerateVideo: boolean;
    /** Artifacts produced so far; absent until the first one lands. */
    live?: RunLive;
}

/** Result of `POST /generation-runs/:id/finalize`. Finalizing prepares the advertisement; it never renders or charges. */
export interface FinalizeResult {
    created: boolean;
    advertisementId: string;
    projectId: string;
    audioAssetId: string;
}
