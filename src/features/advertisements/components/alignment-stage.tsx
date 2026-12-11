'use client';

import { useTranslations } from 'next-intl';
import { AudioLines } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';

import type { AlignmentJobView } from '../types';

/**
 * The measuring stage, while the narration is still being measured.
 *
 * It shows two things a person can act on: that the words are being measured against the voice, and
 * how far the measurement has got. A queued job has no window count yet, so it says so instead of
 * showing a bar at zero - a bar that never moves is worse than no bar.
 *
 * Nothing here promises a wait that does not exist. The line says what is happening to the words,
 * not that a render is being held for them.
 */
export function AlignmentStage({ alignment }: { alignment: AlignmentJobView | null | undefined }) {
    const t = useTranslations('advertisements');

    if (!alignment) return null;
    if (alignment.status !== 'queued' && alignment.status !== 'running') return null;

    const done = alignment.progress?.done ?? 0;
    const windows = alignment.progress?.windows ?? 0;
    const percent = windows > 0 ? Math.min(100, Math.round((done / windows) * 100)) : 0;

    return (
        <Alert role="status" className="min-w-0">
            <AudioLines className="size-4" aria-hidden="true" />
            <AlertTitle className="break-words">{t('jobStatus.aligning')}</AlertTitle>
            <AlertDescription className="min-w-0 space-y-2">
                {windows > 0 ? (
                    <>
                        <Progress value={percent} aria-label={t('jobStatus.aligning')} />
                        <p className="text-xs break-words">
                            {t('render.aligningProgress', { done, windows, percent })}
                        </p>
                    </>
                ) : (
                    // Running but no window finished yet is not the same as queued: saying "queued"
                    // to someone whose measurement has already started is simply wrong.
                    <p className="text-xs break-words">
                        {t(alignment.status === 'running' ? 'render.aligningStarted' : 'render.aligningQueued')}
                    </p>
                )}
            </AlertDescription>
        </Alert>
    );
}
