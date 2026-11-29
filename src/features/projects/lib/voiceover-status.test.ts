import { describe, expect, it } from 'vitest';

import type { VoiceoverRecord } from '@/features/advertisements/types';
import { validateVoiceoverSegments } from './voiceover-status';

const record = (segments: VoiceoverRecord['segments'], scriptId = 's1'): VoiceoverRecord =>
    ({
        projectId: 'p1',
        advertisementId: 'ad1',
        scriptId,
        scriptVersion: 3,
        scriptHash: 'server-hash',
        language: 'ar',
        locale: 'ar-XA',
        voiceId: 'v1',
        provider: 'nvidia-audio',
        model: 'model',
        format: 'wav',
        sampleRateHz: 22050,
        durationSec: 10,
        fileUrl: 'https://res.cloudinary.com/demo/all.wav',
        publicId: 'all',
        status: 'partial',
        segments,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
    }) as VoiceoverRecord;

const segment = (
    id: string,
    index: number,
    text: string,
    status: VoiceoverRecord['segments'][number]['status'],
    fileUrl?: string
) =>
    ({
        id,
        index,
        text,
        charStart: 0,
        charEnd: text.length,
        sha256: `sha-${id}`,
        status,
        fileUrl,
        durationSec: fileUrl ? 3 : undefined,
        attempts: 1,
    }) as VoiceoverRecord['segments'][number];

describe('WP5 voiceover segment validation', () => {
    it('keeps completed stored segments only when text and durable URL still match', () => {
        const stored = record([
            segment('seg-1', 0, 'scene one', 'completed', 'https://res.cloudinary.com/demo/1.wav'),
            segment('seg-2', 1, 'old scene two', 'completed', 'https://res.cloudinary.com/demo/2.wav'),
            segment('seg-3', 2, 'scene three', 'failed'),
        ]);

        const rows = validateVoiceoverSegments(['scene one', 'scene two', 'scene three'], stored, 's1');

        expect(rows.map((row) => row.status)).toEqual(['ready', 'invalid', 'failed']);
        expect(rows[0]?.fileUrl).toBe('https://res.cloudinary.com/demo/1.wav');
        expect(rows[0]?.id).toBe('seg-1');
        expect(rows[1]?.fileUrl).toBeUndefined();
        expect(rows[2]?.id).toBe('seg-3');
        expect(rows.some((row) => row.status === 'ready')).toBe(true);
    });

    it('treats every row as invalid when the stored script identity differs', () => {
        const stored = record(
            [segment('seg-1', 0, 'scene one', 'completed', 'https://res.cloudinary.com/demo/1.wav')],
            'old-script'
        );

        const rows = validateVoiceoverSegments(['scene one'], stored, 's1');

        expect(rows[0]?.status).toBe('invalid');
        expect(rows[0]?.fileUrl).toBeUndefined();
    });

    it('reports missing rows without inventing a segment id', () => {
        const rows = validateVoiceoverSegments(['one', 'two'], undefined, 's1');

        expect(rows.map((row) => row.status)).toEqual(['missing', 'missing']);
        expect(rows.every((row) => row.id === undefined && row.fileUrl === undefined)).toBe(true);
    });
});
