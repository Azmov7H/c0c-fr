'use client';

import { useTranslations } from 'next-intl';
import { AlertTriangle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

import type { ImageDegradation } from '../types';

/**
 * The degraded-photos warning, in one place.
 *
 * The composition panel shows it while the ad is being built; the finished
 * render shows it again, because "your video is ready" is exactly the moment a
 * repeated photo or a topic-fallback scene would otherwise go unnoticed. Same
 * words in both places, so the two screens cannot drift apart.
 */
export function ImageDegradationNotice({
    degradation,
    className,
}: {
    degradation: ImageDegradation | null;
    className?: string;
}) {
    const t = useTranslations('advertisements');

    if (!degradation) return null;

    return (
        <Alert variant="destructive" role="status" className={className}>
            <AlertTriangle className="size-4" aria-hidden="true" />
            <AlertTitle>{t('composition.degradedTitle')}</AlertTitle>
            <AlertDescription>
                <ul className="list-disc space-y-1 ps-4">
                    {degradation.repeatedPhoto ? <li>{t('composition.degradedRepeated')}</li> : null}
                    {degradation.topicFallbackScenes.length > 0 ? (
                        <li>
                            {t('composition.degradedTopic', {
                                count: degradation.topicFallbackScenes.length,
                            })}
                        </li>
                    ) : null}
                    {degradation.weakScenes.length > 0 ? (
                        <li>
                            {t('composition.degradedWeak', {
                                count: degradation.weakScenes.length,
                            })}
                        </li>
                    ) : null}
                </ul>
            </AlertDescription>
        </Alert>
    );
}
