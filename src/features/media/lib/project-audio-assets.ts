import { audioLayerOf, type AudioAssetType, type AudioSuggestion } from '@/features/audio/types';
import type { MediaItem } from '../services/media.service';

export type AudioAssetLabels = Record<Exclude<AudioAssetType, 'soundmail'>, string>;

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
        // Sound Mail (the project voice message) is not a library asset: the
        // owner does not want the feature, so its rows never become cards.
        .filter((row) => !row.isDeleted && audioLayerOf(row) !== 'soundmail')
        .filter((row) => Boolean(row.fileUrl || row.narrationSegments?.length))
        .map((row) => {
            const layer = audioLayerOf(row);
            const parts = row.narrationSegments ?? [];
            // A narration past the upload cap is stored as ordered parts and has
            // no merged URL. The player starts on part one; the card says how
            // many parts there are so it is not mistaken for the whole read.
            const playableUrl = row.fileUrl ?? parts[0]?.fileUrl;
            return {
                _id: `audio-${row.id}`,
                userId: row.userId,
                projectId: row.projectId || projectId,
                title: (labels as Record<string, string | undefined>)[layer] ?? labels.narration,
                category: 'audio',
                source: row.source === 'uploaded' ? 'upload' : row.source === 'external' ? 'external' : 'generated',
                mimeType: row.format === 'wav' ? 'audio/wav' : row.format === 'ogg' ? 'audio/ogg' : row.format === 'm4a' ? 'audio/mp4' : 'audio/mpeg',
                fileUrl: playableUrl,
                duration: row.durationSeconds,
                fileSize: row.fileSize,
                isPublic: false,
                metadata: { audioLayer: layer, audioSuggestionId: row.id, ...(parts.length > 1 ? { parts: parts.length } : {}) },
                createdAt: row.createdAt,
                updatedAt: row.updatedAt,
            } satisfies MediaItem;
        })
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** How many stored parts a card's player covers, 0 when the row is a single file. */
export function audioPartsOf(item: MediaItem): number {
    const parts = item.metadata?.parts;
    return typeof parts === 'number' ? parts : 0;
}
