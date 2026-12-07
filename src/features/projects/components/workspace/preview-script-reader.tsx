'use client';

import { useTranslations } from 'next-intl';

import type { SceneVoiceStatus } from '../../lib/voiceover-status';

export interface ReadableScene {
    order: number;
    /** The line that is actually spoken, never the scene title. */
    text: string;
    durationSeconds?: number;
    voiceStatus?: SceneVoiceStatus;
    voiceUrl?: string;
}

/**
 * The script as a reader, not a dashboard: one column, paragraph text at
 * reading size, scene markers kept small. The scenes tab keeps the review
 * view with images, transitions and badges; this one exists because the owner
 * asked to read the script before exporting, and a grid of thumbnails is not
 * something a person can read.
 */
export function PreviewScriptReader({
    scenes,
    narrationUrl,
    narrationParts,
}: {
    scenes: ReadableScene[];
    narrationUrl?: string;
    narrationParts?: number;
}) {
    const t = useTranslations('workspace');

    const statusLabel = (status: SceneVoiceStatus) => {
        switch (status) {
            case 'ready':
                return t('preview.voiceReady');
            case 'failed':
                return t('preview.voiceFailed');
            case 'invalid':
                return t('preview.voiceStale');
            case 'missing':
                return t('preview.voiceMissing');
        }
    };

    return (
        <div className="space-y-5">
            {narrationUrl ? (
                <div className="space-y-1.5">
                    <span className="text-xs font-medium">{t('preview.fullNarration')}</span>
                    <audio
                        controls
                        preload="none"
                        src={narrationUrl}
                        className="w-full sm:w-96"
                        aria-label={t('preview.fullNarrationAria')}
                        aria-describedby="preview-narration-playback"
                    />
                    {narrationParts && narrationParts > 1 ? (
                        <p className="text-xs text-muted-foreground">
                            {t('preview.narrationParts', { count: narrationParts })}
                        </p>
                    ) : null}
                </div>
            ) : null}

            <article
                dir="auto"
                aria-label={t('preview.readerAria')}
                className="max-w-[68ch] space-y-7 text-base leading-7"
            >
                {scenes.map((scene, index) => (
                    <section key={scene.order} className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">
                                {t('audio.scene', { n: index + 1 })}
                            </span>
                            {scene.durationSeconds ? (
                                <span>
                                    <span className="sr-only">{t('preview.sceneDuration')}</span>
                                    {t('preview.seconds', { seconds: scene.durationSeconds })}
                                </span>
                            ) : null}
                            {scene.voiceStatus ? <span>{statusLabel(scene.voiceStatus)}</span> : null}
                        </div>
                        {scene.text.trim() ? (
                            <p className="whitespace-pre-wrap">{scene.text}</p>
                        ) : (
                            <p className="text-muted-foreground">{t('preview.readerNoText')}</p>
                        )}
                        {scene.voiceUrl ? (
                            <audio
                                controls
                                preload="none"
                                src={scene.voiceUrl}
                                className="w-full"
                                aria-label={t('preview.sceneVoiceAria', { n: index + 1 })}
                                aria-describedby="preview-narration-playback"
                            />
                        ) : null}
                    </section>
                ))}
            </article>
        </div>
    );
}
