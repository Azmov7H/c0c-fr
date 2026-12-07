'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { clampSpans, detectSpeechSpans, splitSpanAt, toPeaks, type SpeechSpan } from '@/lib/audio/narration-spans';

/**
 * The waveform the user edits their own narration on.
 *
 * The spans come from the recording itself, not from a guess at how long the words take, and the
 * markers are the source of truth: whatever this component reports is what the plan cuts on. Text
 * is passed in rather than translated here, so the page owns the wording in every locale.
 */
export interface NarrationWaveformLabels {
    reading: string;
    unreadable: string;
    hint: string;
    region: string;
    marker: string;
}

export interface NarrationWaveformProps {
    /** The narration file, as the browser can fetch it. */
    src: string;
    labels?: NarrationWaveformLabels;
    /** Called with the markers after detection and after every edit. */
    onSpansChange?: (spans: SpeechSpan[]) => void;
    /** Bars drawn across the panel. */
    bars?: number;
    /**
     * The markers the user already saved. When present they are what the panel shows: detection is
     * only the starting point for a recording nobody has edited yet.
     */
    savedSpans?: SpeechSpan[] | null;
    /**
     * Whether the user can move the markers. Off until the markers can be saved, so a drag never
     * looks like an edit that survived.
     */
    editable?: boolean;
}

const DEFAULT_LABELS: NarrationWaveformLabels = {
    reading: 'Reading the recording…',
    unreadable: 'This recording could not be read in the browser.',
    hint: 'Drag a marker to move a boundary. Click a line to split it.',
    region: 'Narration waveform and scene markers',
    marker: 'Scene marker',
};

type AudioContextCtor = typeof AudioContext;

const audioContextCtor = (): AudioContextCtor | undefined => {
    if (typeof window === 'undefined') return undefined;
    const scope = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
    return scope.AudioContext ?? scope.webkitAudioContext;
};


interface SpanHandleProps {
    span: SpeechSpan;
    edge: 'start' | 'end';
    index: number;
    durationSec: number;
    height: number;
    label: string;
    onBeginDrag: (index: number, edge: 'start' | 'end') => void;
    onNudge: (event: React.KeyboardEvent<SVGRectElement>, index: number, edge: 'start' | 'end') => void;
}

/** One draggable edge of one span: a visible line and a wider, invisible grab area. */
function SpanHandle({ span, edge, index, durationSec, height, label, onBeginDrag, onNudge }: SpanHandleProps) {
    const x = (span[edge] / durationSec) * 100;
    return (
        <g>
            <rect x={x - 0.4} y={0} width={0.8} height={height} className="fill-primary" />
            <rect
                role="slider"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={Math.round(durationSec)}
                aria-valuenow={Math.round(span[edge])}
                tabIndex={0}
                x={x - 2}
                y={0}
                width={4}
                height={height}
                className="cursor-ew-resize fill-transparent"
                onPointerDown={() => onBeginDrag(index, edge)}
                onKeyDown={(event) => onNudge(event, index, edge)}
            />
        </g>
    );
}

export function NarrationWaveform({
    src,
    labels = DEFAULT_LABELS,
    onSpansChange,
    bars = 480,
    editable = true,
    savedSpans = null,
}: NarrationWaveformProps) {
    const [peaks, setPeaks] = useState<number[]>([]);
    const [durationSec, setDurationSec] = useState(0);
    const [spans, setSpans] = useState<SpeechSpan[]>([]);
    const [failed, setFailed] = useState(false);
    const surface = useRef<SVGSVGElement | null>(null);
    const dragging = useRef<{ index: number; edge: 'start' | 'end' } | null>(null);

    useEffect(() => {
        let cancelled = false;
        const read = async () => {
            const Ctor = audioContextCtor();
            if (!Ctor) {
                if (!cancelled) setFailed(true);
                return;
            }
            try {
                const response = await fetch(src);
                if (!response.ok) throw new Error(String(response.status));
                const bytes = await response.arrayBuffer();
                const context = new Ctor();
                const audio = await context.decodeAudioData(bytes);
                await context.close();
                if (cancelled) return;
                const samples = audio.getChannelData(0);
                const found =
                    savedSpans && savedSpans.length > 0
                        ? clampSpans(savedSpans, audio.duration)
                        : detectSpeechSpans(samples, audio.sampleRate);
                setPeaks(toPeaks(samples, bars));
                setDurationSec(audio.duration);
                setSpans(found);
                onSpansChange?.(found);
            } catch {
                if (!cancelled) setFailed(true);
            }
        };
        void read();
        return () => {
            cancelled = true;
        };
        // onSpansChange is a reporting callback; re-reading the file because it changed identity
        // would throw away the user's markers.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src, bars]);

    const publish = useCallback(
        (next: SpeechSpan[]) => {
            const clean = clampSpans(next, durationSec);
            setSpans(clean);
            onSpansChange?.(clean);
        },
        [durationSec, onSpansChange]
    );

    const timeAt = useCallback(
        (clientX: number): number => {
            const box = surface.current?.getBoundingClientRect();
            if (!box || box.width === 0 || durationSec === 0) return 0;
            return Math.max(0, Math.min(durationSec, ((clientX - box.left) / box.width) * durationSec));
        },
        [durationSec]
    );

    const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
        const active = dragging.current;
        if (!active) return;
        const at = timeAt(event.clientX);
        const next = spans.map((span, index) =>
            index === active.index ? { ...span, [active.edge]: at } : span
        );
        publish(next);
    };

    /** Arrow keys move a marker: 0.1 s a press, a whole second with shift. */
    const nudge = useCallback(
        (event: React.KeyboardEvent<SVGRectElement>, index: number, edge: 'start' | 'end') => {
            const step = event.shiftKey ? 1 : 0.1;
            const delta = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
            if (delta === 0) return;
            event.preventDefault();
            publish(spans.map((row, rowIndex) => (rowIndex === index ? { ...row, [edge]: row[edge] + delta } : row)));
        },
        [publish, spans]
    );

    const endDrag = useCallback(() => {
        dragging.current = null;
    }, []);

    const beginDrag = useCallback((index: number, edge: 'start' | 'end') => {
        dragging.current = { index, edge };
    }, []);

    if (failed) {
        return (
            <p className="text-sm text-muted-foreground" data-testid="narration-waveform-error">
                {labels.unreadable}
            </p>
        );
    }

    if (peaks.length === 0) {
        return (
            <p className="text-sm text-muted-foreground" data-testid="narration-waveform-reading">
                {labels.reading}
            </p>
        );
    }

    const height = 96;
    const barWidth = 100 / peaks.length;

    return (
        <div className="space-y-2">
            <svg
                ref={surface}
                role="img"
                aria-label={labels.region}
                viewBox={`0 0 100 ${height}`}
                preserveAspectRatio="none"
                className="h-24 w-full touch-none rounded-md border border-border bg-muted/30"
                data-testid="narration-waveform"
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerLeave={endDrag}
            >
                {spans.map((span, index) => (
                    <rect
                        key={`span-${index}`}
                        x={(span.start / durationSec) * 100}
                        y={0}
                        width={((span.end - span.start) / durationSec) * 100}
                        height={height}
                        className="fill-primary/10"
                        onClick={editable ? (event) => publish(splitSpanAt(spans, timeAt(event.clientX))) : undefined}
                    />
                ))}
                {peaks.map((peak, index) => (
                    <rect
                        key={`bar-${index}`}
                        x={index * barWidth}
                        y={(height - peak * height) / 2}
                        width={barWidth * 0.8}
                        height={Math.max(1, peak * height)}
                        className="fill-foreground/40"
                    />
                ))}
                {editable &&
                    spans.map((span, index) =>
                    (['start', 'end'] as const).map((edge) => (
                        <SpanHandle
                            key={`handle-${index}-${edge}`}
                            span={span}
                            edge={edge}
                            index={index}
                            durationSec={durationSec}
                            height={height}
                            label={`${labels.marker} ${index + 1}`}
                            onBeginDrag={beginDrag}
                            onNudge={nudge}
                        />
                    ))
                )}
            </svg>
            {editable ? <p className="text-xs text-muted-foreground">{labels.hint}</p> : null}
        </div>
    );
}
