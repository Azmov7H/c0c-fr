import { describe, expect, it } from 'vitest';

import type { GenerationTranslator } from './labels';
import {
    durationLabel,
    languageLabel,
    platformLabel,
    runStatusLabel,
    stepLabel,
    stepErrorCode,
    stepErrorDescription,
    stepStatusLabel,
    styleLabel,
} from './labels';
import { GENERATION_PLATFORMS, GENERATION_STYLES } from '../types';

/** The translator is faked: these tests prove the KEY each label reads, not the copy. */
const t = ((key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key) as unknown as GenerationTranslator;

describe('generation labels', () => {
    it('maps every platform to its catalog key', () => {
        for (const platform of GENERATION_PLATFORMS) {
            expect(platformLabel(t, platform)).toBe(`platform.${platform}`);
        }
    });

    it('maps every style to its catalog key', () => {
        for (const style of GENERATION_STYLES) {
            expect(styleLabel(t, style)).toBe(`style.${style}`);
        }
    });

    it('maps the three languages and passes an unknown one through', () => {
        expect(languageLabel(t, 'ar-EG')).toBe('language.arEG');
        expect(languageLabel(t, 'ar')).toBe('language.ar');
        expect(languageLabel(t, 'en')).toBe('language.en');
        expect(languageLabel(t, 'fr')).toBe('fr');
    });

    it('maps every duration, with null as "no limit"', () => {
        expect(durationLabel(t, 15)).toBe('duration.s15');
        expect(durationLabel(t, 30)).toBe('duration.s30');
        expect(durationLabel(t, 60)).toBe('duration.s60');
        expect(durationLabel(t, 90)).toBe('duration.s90');
        expect(durationLabel(t, 180)).toBe('duration.s180');
        expect(durationLabel(t, null)).toBe('duration.none');
        expect(durationLabel(t, 45)).toBe('45');
    });

    it('maps every workflow step and passes an unknown one through', () => {
        for (const step of ['context', 'images', 'script', 'voiceover', 'sfx', 'storyboard']) {
            expect(stepLabel(t, step)).toBe(`steps.${step}`);
        }
        expect(stepLabel(t, 'render')).toBe('render');
    });

    it('maps every step status and passes an unknown one through', () => {
        for (const status of ['pending', 'running', 'done', 'failed', 'skipped']) {
            expect(stepStatusLabel(t, status)).toBe(`stepStatus.${status}`);
        }
        expect(stepStatusLabel(t, 'paused')).toBe('paused');
    });

    it('maps every run status', () => {
        for (const status of ['queued', 'running', 'ready', 'failed'] as const) {
            expect(runStatusLabel(t, status)).toBe(`status.${status}`);
        }
    });

    it('reads the code off a step error and keeps the detail out of it', () => {
        expect(stepErrorCode('VOICE_LOCALE_UNSUPPORTED: ar-EG is not a verified voice locale')).toBe(
            'VOICE_LOCALE_UNSUPPORTED'
        );
        expect(stepErrorCode('PROVIDER_OFF')).toBe('PROVIDER_OFF');
    });

    it('explains a known step error in the language the reader chose', () => {
        expect(
            stepErrorDescription(t, 'VOICE_LOCALE_UNSUPPORTED: ar-EG is not verified', 'ar-EG')
        ).toEqual({
            code: 'VOICE_LOCALE_UNSUPPORTED',
            explanation: 'errors.voiceLocaleUnsupported:{"language":"language.arEG"}',
        });
    });

    it('explains a deployment-wide narration gate without asking for a language', () => {
        expect(stepErrorDescription(t, 'AI_VOICE_GATED: narration is off', 'ar-EG')).toEqual({
            code: 'AI_VOICE_GATED',
            explanation: 'errors.voiceoverDisabled',
        });
    });

    it('leaves an unknown step error with its code and no invented explanation', () => {
        expect(stepErrorDescription(t, 'SOMETHING_NEW: detail', 'en')).toEqual({
            code: 'SOMETHING_NEW',
            explanation: null,
        });
    });
});
