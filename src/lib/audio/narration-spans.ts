/**
 * Where the talking is in a voice-over the user uploaded.
 *
 * The browser already has the decoded audio for the waveform, so the spans are found here rather
 * than on the server: no upload round trip, no ffmpeg, and the editor can redraw the moment a
 * marker moves. The rules are deliberately plain — loud enough to be speech, long enough to be a
 * line, close enough to the next one to be the same breath.
 */

export interface SpeechSpan {
    start: number;
    end: number;
}

export interface DetectOptions {
    /** A span shorter than this is a click or a breath, not a line of narration. */
    minSpeechSec?: number;
    /** A pause shorter than this stays inside one span. */
    minGapSec?: number;
    /** A frame quieter than this fraction of the loudest frame counts as silence. */
    silenceRatio?: number;
    /** Analysis window. 20 ms is short enough to place a marker by ear. */
    frameMs?: number;
}

const DEFAULT_MIN_SPEECH_SEC = 0.35;
const DEFAULT_MIN_GAP_SEC = 0.25;
const DEFAULT_SILENCE_RATIO = 0.08;
const DEFAULT_FRAME_MS = 20;

/** The loudness of each analysis window, in the same units as the samples. */
export const frameRms = (samples: Float32Array, sampleRate: number, frameMs = DEFAULT_FRAME_MS): number[] => {
    if (sampleRate <= 0 || samples.length === 0) return [];
    const size = Math.max(1, Math.round((frameMs / 1000) * sampleRate));
    const frames: number[] = [];
    for (let offset = 0; offset < samples.length; offset += size) {
        const end = Math.min(offset + size, samples.length);
        let sum = 0;
        for (let i = offset; i < end; i += 1) {
            const value = samples[i]!;
            sum += value * value;
        }
        frames.push(Math.sqrt(sum / (end - offset)));
    }
    return frames;
};

const round3 = (value: number): number => Number(value.toFixed(3));

/**
 * The stretches that carry speech. Silence is measured against the loudest frame rather than an
 * absolute level, because a quiet recording is still a recording.
 */
export const detectSpeechSpans = (
    samples: Float32Array,
    sampleRate: number,
    options: DetectOptions = {}
): SpeechSpan[] => {
    const frames = frameRms(samples, sampleRate, options.frameMs ?? DEFAULT_FRAME_MS);
    if (frames.length === 0) return [];
    // Not Math.max(...frames): a twelve second recording is already six hundred thousand frames and
    // spreading them overflows the call stack, which is how this broke on a real file.
    let peak = 0;
    for (const level of frames) if (level > peak) peak = level;
    if (!(peak > 0)) return [];
    const floor = peak * (options.silenceRatio ?? DEFAULT_SILENCE_RATIO);
    const frameSec = (options.frameMs ?? DEFAULT_FRAME_MS) / 1000;

    const spans: SpeechSpan[] = [];
    let open: number | null = null;
    frames.forEach((level, index) => {
        const loud = level >= floor;
        if (loud && open === null) open = index * frameSec;
        if (!loud && open !== null) {
            spans.push({ start: open, end: index * frameSec });
            open = null;
        }
    });
    if (open !== null) spans.push({ start: open, end: samples.length / sampleRate });

    return mergeAdjacent(clampSpans(spans, samples.length / sampleRate), options.minGapSec ?? DEFAULT_MIN_GAP_SEC)
        .filter((span) => span.end - span.start >= (options.minSpeechSec ?? DEFAULT_MIN_SPEECH_SEC))
        .map((span) => ({ start: round3(span.start), end: round3(span.end) }));
};

/** Sorted, inside the file, and never overlapping: what the editor and the plan both expect. */
export const clampSpans = (spans: SpeechSpan[], totalSec: number): SpeechSpan[] => {
    const sorted = [...spans]
        .filter((span) => Number.isFinite(span.start) && Number.isFinite(span.end))
        .sort((a, b) => a.start - b.start);
    const out: SpeechSpan[] = [];
    for (const span of sorted) {
        const start = Math.max(0, Math.min(span.start, totalSec));
        const end = Math.max(start, Math.min(span.end, totalSec));
        const last = out[out.length - 1];
        if (last && start < last.end) {
            last.end = Math.max(last.end, end);
        } else {
            out.push({ start, end });
        }
    }
    return out;
};

/** Close up pauses shorter than `gapSec`, so a breath does not split a line in two. */
export const mergeAdjacent = (spans: SpeechSpan[], gapSec: number): SpeechSpan[] => {
    const out: SpeechSpan[] = [];
    for (const span of spans) {
        const last = out[out.length - 1];
        if (last && span.start - last.end < gapSec) {
            last.end = Math.max(last.end, span.end);
        } else {
            out.push({ ...span });
        }
    }
    return out;
};

/** A marker the user dragged: split the span that contains it, or start a new one inside a pause. */
export const splitSpanAt = (spans: SpeechSpan[], atSec: number): SpeechSpan[] => {
    const out: SpeechSpan[] = [];
    for (const span of spans) {
        if (atSec > span.start + 0.05 && atSec < span.end - 0.05) {
            out.push({ start: span.start, end: atSec }, { start: atSec, end: span.end });
        } else {
            out.push({ ...span });
        }
    }
    return out;
};

/**
 * A fixed number of bars for drawing, each the loudest sample in its slice. The waveform is drawn
 * at whatever width the panel has, so the bar count is a drawing decision, not an audio one.
 */
export const toPeaks = (samples: Float32Array, bars: number): number[] => {
    if (bars <= 0 || samples.length === 0) return [];
    const size = samples.length / bars;
    const peaks: number[] = [];
    for (let bar = 0; bar < bars; bar += 1) {
        const start = Math.floor(bar * size);
        const end = Math.min(samples.length, Math.max(start + 1, Math.floor((bar + 1) * size)));
        let peak = 0;
        for (let i = start; i < end; i += 1) {
            const value = Math.abs(samples[i]!);
            if (value > peak) peak = value;
        }
        peaks.push(peak);
    }
    let loudest = 0;
    for (const peak of peaks) if (peak > loudest) loudest = peak;
    return loudest > 0 ? peaks.map((peak) => Number((peak / loudest).toFixed(3))) : peaks;
};
