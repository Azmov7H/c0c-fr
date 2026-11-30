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
export const GENERATION_DURATIONS = [15, 30, 60, 90, 180, null] as const;
export type GenerationDuration = (typeof GENERATION_DURATIONS)[number];

/** The five inputs the user gives. Everything else is decided by the platform. */
export interface GenerationInput {
    projectName: string;
    platform: GenerationPlatform;
    durationSec: number | null;
    language: string;
    style: GenerationStyle;
}

export const GENERATION_STEPS = [
    'context',
    'images',
    'script',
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

/** Secret-free progress view returned by the run endpoints. */
export interface RunProgress {
    id: string;
    status: RunStatus;
    progress: number;
    steps: RunStepView[];
    canGenerateVideo: boolean;
}
