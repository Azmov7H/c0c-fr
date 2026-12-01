import type { useTranslations } from 'next-intl';

import type { GenerationPlatform, GenerationStyle, RunStatus } from '../types';

export type GenerationTranslator = ReturnType<typeof useTranslations<'generation'>>;

/**
 * Enum → catalog switches stay literal so `scripts/i18n/extract-usage.mjs` can
 * prove every label exists. The wire codes the backend sends are never
 * translated: an unknown step or status falls through as its own code.
 */
export function platformLabel(t: GenerationTranslator, platform: GenerationPlatform): string {
    switch (platform) {
        case 'youtube': return t('platform.youtube');
        case 'tiktok': return t('platform.tiktok');
        case 'instagram': return t('platform.instagram');
        case 'facebook': return t('platform.facebook');
        case 'x': return t('platform.x');
        case 'linkedin': return t('platform.linkedin');
        case 'other': return t('platform.other');
    }
}

export function styleLabel(t: GenerationTranslator, style: GenerationStyle): string {
    switch (style) {
        case 'explainer': return t('style.explainer');
        case 'promo': return t('style.promo');
        case 'story': return t('style.story');
        case 'minimal': return t('style.minimal');
        case 'energetic': return t('style.energetic');
    }
}

export function languageLabel(t: GenerationTranslator, language: string): string {
    switch (language) {
        case 'ar-EG': return t('language.arEG');
        case 'ar': return t('language.ar');
        case 'en': return t('language.en');
        default: return language;
    }
}

/** `null` is "no limit" — the workflow decides the length. */
export function durationLabel(t: GenerationTranslator, durationSec: number | null): string {
    switch (durationSec) {
        case 15: return t('duration.s15');
        case 30: return t('duration.s30');
        case 60: return t('duration.s60');
        case 90: return t('duration.s90');
        case 180: return t('duration.s180');
        case null: return t('duration.none');
        default: return String(durationSec);
    }
}

export function stepLabel(t: GenerationTranslator, step: string): string {
    switch (step) {
        case 'context': return t('steps.context');
        case 'images': return t('steps.images');
        case 'script': return t('steps.script');
        case 'voiceover': return t('steps.voiceover');
        case 'sfx': return t('steps.sfx');
        case 'storyboard': return t('steps.storyboard');
        default: return step;
    }
}

export function stepStatusLabel(t: GenerationTranslator, status: string): string {
    switch (status) {
        case 'pending': return t('stepStatus.pending');
        case 'running': return t('stepStatus.running');
        case 'done': return t('stepStatus.done');
        case 'failed': return t('stepStatus.failed');
        case 'skipped': return t('stepStatus.skipped');
        default: return status;
    }
}

export function runStatusLabel(t: GenerationTranslator, status: RunStatus): string {
    switch (status) {
        case 'queued': return t('status.queued');
        case 'running': return t('status.running');
        case 'ready': return t('status.ready');
        case 'failed': return t('status.failed');
    }
}

/** A step error arrives as `<CODE>: <detail>`; only the code is translatable. */
export function stepErrorCode(error: string): string {
    return error.split(':', 1)[0].trim();
}

export interface StepErrorDescription {
    code: string;
    /** Localized explanation of the code, or null when this build knows none. */
    explanation: string | null;
}

/**
 * The code is the contract; the detail after it is English prose from the
 * backend. A code we know gets a localized sentence the user can act on, and
 * the raw code stays visible underneath as the technical reference.
 */
export function stepErrorDescription(
    t: GenerationTranslator,
    error: string,
    language: string
): StepErrorDescription {
    const code = stepErrorCode(error);
    switch (code) {
        case 'VOICE_LOCALE_UNSUPPORTED':
            return {
                code,
                explanation: t('errors.voiceLocaleUnsupported', {
                    language: languageLabel(t, language),
                }),
            };
        // Not a language problem: narration is off for the whole deployment, so
        // no language choice would have helped and a retry will not either.
        case 'AI_VOICE_GATED':
            return { code, explanation: t('errors.voiceoverDisabled') };
        default:
            return { code, explanation: null };
    }
}

/**
 * Codes the backend refuses a run with at creation, before any provider step. Each is named to the user;
 * nothing is mapped to a different platform, aspect or language on their behalf.
 */
export function creationErrorExplanation(
    t: GenerationTranslator,
    code: string | null,
    values: { platform: GenerationPlatform; language: string }
): string | null {
    switch (code) {
        case 'RUN_PLATFORM_UNSUPPORTED':
            return t('errors.platformUnsupported', { platform: platformLabel(t, values.platform) });
        case 'RUN_ASPECT_UNSUPPORTED':
            return t('errors.aspectUnsupported', { platform: platformLabel(t, values.platform) });
        case 'RUN_LANGUAGE_UNSUPPORTED':
            return t('errors.languageUnsupported', { language: languageLabel(t, values.language) });
        case 'VOICE_LOCALE_UNSUPPORTED':
            return t('errors.voiceLocaleUnsupportedEarly', { language: languageLabel(t, values.language) });
        case 'AI_VOICE_GATED':
            return t('errors.voiceoverDisabledEarly');
        case 'VOICE_PROVIDER_UNAVAILABLE':
        case 'VOICE_VOICE_INCOMPATIBLE':
            return t('errors.voiceUnavailableEarly');
        default:
            return null;
    }
}
