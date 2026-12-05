'use client';

import { useTranslations } from 'next-intl';
import { Volume2 } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useProjectAudio } from '@/features/audio/hooks/use-audio';
import { audioLayerOf } from '@/features/audio/types';

/**
 * Dec 5 feedback: the preview must let the writer hear the sound effects and
 * the voice-over before exporting. A layer with stored bytes plays here; a
 * layer that only carries suggestions says so instead of pretending to be
 * audio. Loaded on demand so the project route keeps its first-load budget.
 */
export function PreviewSoundCard({ projectId }: { projectId: string }) {
    const t = useTranslations('workspace');
    const audio = useProjectAudio(projectId);

    const layers = (audio.data ?? []).filter((row) => !row.isDeleted);
    const playable = layers.filter(
        (row) => (audioLayerOf(row) === 'music' || audioLayerOf(row) === 'sfx') && Boolean(row.fileUrl)
    );
    const suggested = layers
        .filter((row) => audioLayerOf(row) === 'sfx')
        .flatMap((row) => row.sfxSuggestions ?? []);
    const narrationRow = layers.find(
        (row) => audioLayerOf(row) === 'narration' && row.status === 'completed'
    );
    const narrationParts = narrationRow?.narrationSegments ?? [];
    // A narration past the upload cap is stored as ordered parts with no merged
    // file; the player starts on part one and the label says how many there are.
    const narrationUrl = narrationRow?.fileUrl ?? narrationParts[0]?.fileUrl;

    if (!playable.length && !suggested.length && !narrationUrl) return null;

    return (
        <Card id="preview-sound">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Volume2 className="size-4" aria-hidden="true" />
                    {t('preview.soundTitle')}
                    {playable.length ? <Badge variant="secondary">{playable.length}</Badge> : null}
                </CardTitle>
                <CardDescription>{t('preview.soundDescription')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {narrationUrl ? (
                    <div className="space-y-1.5">
                        <span className="text-xs font-medium">{t('preview.fullNarration')}</span>
                        <audio
                            controls
                            preload="none"
                            src={narrationUrl}
                            className="w-full sm:w-96"
                            aria-label={t('preview.fullNarrationAria')}
                        />
                        {narrationParts.length > 1 ? (
                            <span className="block text-[11px] text-muted-foreground">
                                {t('preview.narrationParts', { count: narrationParts.length })}
                            </span>
                        ) : null}
                    </div>
                ) : null}
                {playable.length ? (
                    <ul className="space-y-3">
                        {playable.map((row) => (
                            <li key={row.id} className="space-y-1.5">
                                <span className="text-xs font-medium">
                                    {audioLayerOf(row) === 'music'
                                        ? t('preview.musicLabel', { title: row.musicType || row.mood })
                                        : t('preview.sfxLabel', {
                                              name: row.sfxSuggestions?.[0]?.name ?? row.musicType,
                                          })}
                                </span>
                                <audio
                                    controls
                                    preload="none"
                                    src={row.fileUrl}
                                    className="w-full sm:w-96"
                                    aria-label={t('preview.layerAria', {
                                        title: row.musicType || row.mood,
                                    })}
                                />
                            </li>
                        ))}
                    </ul>
                ) : null}
                {suggested.length ? (
                    <div className="space-y-2">
                        <span className="text-xs font-medium">{t('preview.suggestedTitle')}</span>
                        <ul className="flex flex-wrap gap-2">
                            {suggested.map((effect, index) => (
                                <li key={`${effect.name}-${index}`}>
                                    <Badge variant="outline" dir="auto">
                                        <bdi>{effect.name}</bdi>
                                    </Badge>
                                </li>
                            ))}
                        </ul>
                        <p className="text-xs text-muted-foreground">{t('preview.suggestedNote')}</p>
                    </div>
                ) : null}
            </CardContent>
        </Card>
    );
}
