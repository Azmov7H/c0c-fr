import { audioLayerOf, type AudioAssetType, type AudioSuggestion } from '@/features/audio/types';
import type { MediaItem } from '../services/media.service';

export type AudioAssetLabels = Record<AudioAssetType, string>;

/**
 * The project's generated audio (narration, music, sound effects) lives on
 * AudioSuggestion rows, not in the media collection, so the library's audio
 * tab used to be empty for a project that has a finished voice-over. Map the
 * playable rows into library cards; a row with no stored bytes is skipped
 * rather than shown as a broken player.
 */
export function audioAssetsToMedia(
    rows: AudioSuggestion[] | undefined,
    projectId: string,
    labels: AudioAssetLabels
): MediaItem[] {
    if (!rows?.length) return [];
    return rows
        .filter((row) => !row.isDeleted && Boolean(row.fileUrl))
        .map((row) => {
            const layer = audioLayerOf(row);
            return {
                _id: `audio-${row.id}`,
                userId: row.userId,
                projectId: row.projectId || projectId,
                title: labels[layer] ?? labels.narration,
                category: 'audio',
                source: row.source === 'uploaded' ? 'upload' : row.source === 'external' ? 'external' : 'generated',
                mimeType: row.format === 'wav' ? 'audio/wav' : row.format === 'ogg' ? 'audio/ogg' : row.format === 'm4a' ? 'audio/mp4' : 'audio/mpeg',
                fileUrl: row.fileUrl,
                duration: row.durationSeconds,
                fileSize: row.fileSize,
                isPublic: false,
                metadata: { audioLayer: layer, audioSuggestionId: row.id },
                createdAt: row.createdAt,
                updatedAt: row.updatedAt,
            } satisfies MediaItem;
        })
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
