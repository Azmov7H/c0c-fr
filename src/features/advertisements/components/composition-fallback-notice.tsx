'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/**
 * The "the planner did not write these scenes" notice.
 *
 * When the model cannot be reached the platform still produces a video, but it
 * is drawn by the deterministic composer rather than planned from the script.
 * A small chip in the scene list is not enough: the user gets a plausible video
 * that has nothing to do with what they wrote, and nothing on the page tells
 * them so. This says what happened in plain language, and keeps the provider's
 * own words on a second line for whoever ends up asking support.
 */
export function CompositionFallbackNotice({
    reason,
    generatedBy,
    className,
}: {
    reason: string | null | undefined;
    /**
     * Who wrote the composition this notice is about. A composition the planner wrote is never
     * described as platform-drawn, even when an older failure left its reason on the record.
     * Absent on older records, where the reason alone decides.
     */
    generatedBy?: 'ai' | 'fallback' | null;
    className?: string;
}) {
    const t = useTranslations('advertisements');

    const detail = reason?.trim();
    if (generatedBy === 'ai') return null;
    if (generatedBy !== 'fallback' && !detail) return null;

    return (
        <Alert variant="destructive" role="status" className={className}>
            <AlertTriangle className="size-4" aria-hidden="true" />
            <AlertTitle>{t('composition.fallbackTitle')}</AlertTitle>
            <AlertDescription>
                <p>{t('composition.fallbackBody')}</p>
                {detail ? (
                    <p className="mt-1 text-xs opacity-80">
                        {t('composition.fallbackTechnical', { reason: detail })}
                    </p>
                ) : null}
            </AlertDescription>
        </Alert>
    );
}
