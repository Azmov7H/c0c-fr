import { describe, it, expect } from 'vitest';

import { clampSpans, detectSpeechSpans, frameRms, mergeAdjacent, splitSpanAt, toPeaks } from './narration-spans';

const RATE = 1000;

/** `[seconds, amplitude]` pairs turned into samples, so a test reads as a timeline. */
const build = (parts: [number, number][]): Float32Array => {
    const total = parts.reduce((sum, [secs]) => sum + Math.round(secs * RATE), 0);
    const samples = new Float32Array(total);
    let at = 0;
    for (const [secs, amplitude] of parts) {
        const count = Math.round(secs * RATE);
        for (let i = 0; i < count; i += 1) {
            samples[at + i] = amplitude === 0 ? 0 : amplitude * Math.sin((2 * Math.PI * 200 * i) / RATE);
        }
        at += count;
    }
    return samples;
};

describe('narration speech spans', () => {
    it('finds the talking either side of a pause', () => {
        const spans = detectSpeechSpans(build([[1, 0.5], [1, 0], [1, 0.5]]), RATE);
        expect(spans).toHaveLength(2);
        expect(spans[0]!.start).toBeCloseTo(0, 1);
        expect(spans[0]!.end).toBeCloseTo(1, 1);
        expect(spans[1]!.start).toBeCloseTo(2, 1);
        expect(spans[1]!.end).toBeCloseTo(3, 1);
    });

    it('closes a breath inside one span', () => {
        const spans = detectSpeechSpans(build([[1, 0.5], [0.1, 0], [1, 0.5]]), RATE);
        expect(spans).toHaveLength(1);
        expect(spans[0]!.end).toBeCloseTo(2.1, 1);
    });

    it('drops a click too short to be a line', () => {
        const spans = detectSpeechSpans(build([[1, 0.5], [1, 0], [0.1, 0.5], [1, 0]]), RATE);
        expect(spans).toHaveLength(1);
        expect(spans[0]!.end).toBeCloseTo(1, 1);
    });

    it('survives a recording long enough to overflow a spread', () => {
        // Twelve seconds at 44.1 kHz is ~530k frames; Math.max(...frames) threw on exactly this.
        const samples = new Float32Array(600_000);
        for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i / 20) * 0.4;
        const spans = detectSpeechSpans(samples, 44_100);
        expect(spans.length).toBeGreaterThan(0);
        expect(spans[0]!.start).toBe(0);
        expect(toPeaks(samples, 480)).toHaveLength(480);
    });

    it('returns nothing for a silent file', () => {
        expect(detectSpeechSpans(build([[2, 0]]), RATE)).toEqual([]);
    });

    it('measures loudness per window', () => {
        const frames = frameRms(build([[1, 0.5]]), RATE, 100);
        expect(frames).toHaveLength(10);
        expect(frames.every((value) => value > 0.2 && value < 0.5)).toBe(true);
    });

    it('draws a normalised bar per slice', () => {
        const peaks = toPeaks(build([[1, 0.2], [1, 0.5]]), 4);
        expect(peaks).toHaveLength(4);
        expect(Math.max(...peaks)).toBe(1);
        expect(peaks[0]).toBeCloseTo(0.4, 1);
    });

    it('clamps spans inside the file and keeps them ordered', () => {
        expect(clampSpans([{ start: 2, end: 5 }, { start: -1, end: 1 }], 3)).toEqual([
            { start: 0, end: 1 },
            { start: 2, end: 3 },
        ]);
    });

    it('merges neighbours and splits on a dragged marker', () => {
        expect(mergeAdjacent([{ start: 0, end: 1 }, { start: 1.1, end: 2 }], 0.25)).toEqual([{ start: 0, end: 2 }]);
        expect(splitSpanAt([{ start: 0, end: 2 }], 1)).toEqual([
            { start: 0, end: 1 },
            { start: 1, end: 2 },
        ]);
    });
});
