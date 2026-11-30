'use client';

import { useQuery } from '@tanstack/react-query';

import { projectsService } from '@/features/projects/services/projects.service';

export interface VoiceoverCapability {
    /** `loading` until the deployment has said whether narration works at all. */
    status: 'loading' | 'ready' | 'error';
    /** Narration is switched on for this deployment (the D8 gate). */
    enabled: boolean;
    /** Locales the provider can actually speak, e.g. `['en-US', 'ar-XA']`. */
    locales: readonly string[];
}

/**
 * What this deployment can narrate, straight from the backend.
 *
 * The verified-locale list is not a frontend constant: `speech.enabled` is the
 * D8 gate and `speech.locales` is what the provider has actually verified, both
 * returned by `GET /projects/configuration-options`. While the answer is in
 * flight nothing is blocked — the backend still refuses safely on the step.
 */
export function useVoiceoverCapability(): VoiceoverCapability {
    const query = useQuery({
        // Same key as the advertisements voice panel: one cached answer, not two.
        queryKey: ['projects', 'configuration-options'],
        queryFn: () => projectsService.getConfigurationOptions(),
        staleTime: 5 * 60_000,
    });

    if (query.isLoading) return { status: 'loading', enabled: false, locales: [] };
    if (query.isError || !query.data) return { status: 'error', enabled: false, locales: [] };

    return {
        status: 'ready',
        enabled: query.data.speech.enabled,
        locales: query.data.speech.locales.map((locale) => locale.code),
    };
}
