'use client';

import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

import type { AudioAnalysis } from '../types';

/**
 * Says so when the captions were not measured against the voice.
 *
 * The words land on estimated times in two cases: the narration was never measured (too long, the
 * measurement failed, or the person asked for a fast render), or the ad has no narration at all.
 * Both produce a video that looks finished and captions that sit slightly off the voice, and a
 * finished video is the last place anyone would look for that. The label belongs here, next to the
 * result, not in a log.
 */
export function CaptionsTimingNotice({
    analysis,
    className,
}: {
    analysis: AudioAnalysis | null;
    className?: string;
}) {
    const t = useTranslations('advertisements');

    if (!analysis) return null;
    if (analysis.wordTimingSource === 'measured-alignment') return null;

    return (
        <Alert role="status" className={className}>
            <Info className="size-4" aria-hidden="true" />
            <AlertTitle>{t('render.captionsEstimatedTitle')}</AlertTitle>
            <AlertDescription>{t('render.captionsEstimated')}</AlertDescription>
        </Alert>
    );
}
