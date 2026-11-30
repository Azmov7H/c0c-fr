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
 * Languages the voiceover step can actually narrate today.
 *
 * Mirrors the backend's verified-dialect list (c0c-bake `VERIFIED_DIALECTS`:
 * only Modern Standard Arabic has a real, listened-to voice, at ar-XA). The
 * backend stays the authority; this list only keeps a run from spending the
 * earlier steps on a failure we already know about. Egyptian stays selectable
 * because it is what the user asked for — the surface says plainly that
 * narration is not ready for it yet instead of quietly narrating in MSA.
 */
export const VOICEOVER_VERIFIED_LANGUAGES = ['ar', 'en'] as const;

export function isVoiceoverLanguageVerified(language: string): boolean {
    return (VOICEOVER_VERIFIED_LANGUAGES as readonly string[]).includes(language);
}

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
