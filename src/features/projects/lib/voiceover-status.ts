import type { VoiceoverRecord } from '@/features/advertisements/types';

export type SceneVoiceStatus = 'ready' | 'failed' | 'invalid' | 'missing';

export interface SceneVoiceRow {
    index: number;
    text: string;
    status: SceneVoiceStatus;
    id?: string;
    fileUrl?: string;
    durationSec?: number;
}

/**
 * WP5 — derive per-scene voice state from the approved script and the stored
 * `VoiceoverRecord`. A completed segment is reusable only when its text still
 * matches the scene narration AND its durable file URL is present. A failed
 * segment keeps its id so the supported `retrySegmentId` contract can target
 * it; missing or stale rows get no invented id.
 *
 * The backend owns generation/deduplication and the authoritative script hash;
 * this helper only decides what is safe to show/reuse in the UI.
 */
export function validateVoiceoverSegments(
    narration: readonly string[],
    voiceover: VoiceoverRecord | null | undefined,
    scriptId: string | undefined
): SceneVoiceRow[] {
    const sameScript = Boolean(voiceover && scriptId && voiceover.scriptId === scriptId);
    const byIndex = new Map((voiceover?.segments ?? []).map((segment) => [segment.index, segment]));

    return narration.map((text, index) => {
        const stored = byIndex.get(index);
        if (!sameScript) {
            return { index, text, status: stored ? 'invalid' : 'missing' };
        }
        if (!stored) {
            return { index, text, status: 'missing' };
        }
        const reusable =
            stored.status === 'completed' &&
            stored.text === text &&
            Boolean(stored.fileUrl) &&
            Boolean(stored.durationSec && stored.durationSec > 0);
        if (reusable) {
            return {
                index,
                text,
                status: 'ready',
                id: stored.id,
                fileUrl: stored.fileUrl,
                durationSec: stored.durationSec,
            };
        }
        if (stored.status === 'failed') {
            return { index, text, status: 'failed', id: stored.id };
        }
        return { index, text, status: 'invalid', id: stored.id };
    });
}
