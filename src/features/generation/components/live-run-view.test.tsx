// @vitest-environment jsdom
/**
 * The live view shows what the backend has actually produced: stages as they
 * light up, the script as it is written, the photos as they are picked. These
 * tests mount it with the real Arabic catalog and prove the empty states say
 * what is happening instead of showing a blank panel.
 */
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import arGeneration from '../../../../messages/ar/generation.json';
import type { RunProgress } from '../types';
import { LiveRunView } from './live-run-view';

const renderView = (progress: RunProgress | null, phase: 'creating' | 'running' | 'ready' | 'failed' = 'running') =>
    render(
        <NextIntlClientProvider locale="ar" messages={{ generation: arGeneration }}>
            <LiveRunView progress={progress} phase={phase} />
        </NextIntlClientProvider>
    );

const base = (over: Partial<RunProgress> = {}): RunProgress => ({
    id: 'run-1',
    status: 'running',
    progress: 40,
    steps: [
        { step: 'context', status: 'done' },
        { step: 'script', status: 'running' },
        { step: 'images', status: 'pending' },
        { step: 'voiceover', status: 'pending' },
        { step: 'sfx', status: 'pending' },
        { step: 'storyboard', status: 'pending' },
    ],
    canGenerateVideo: false,
    ...over,
});

afterEach(cleanup);

describe('LiveRunView', () => {
    it('shows the script sections and the scene photos the run has produced', () => {
        renderView(
            base({
                live: {
                    script: [{ id: 's1', label: 'المقدمة', narration: 'أول سطر من النص' }],
                    images: [{ id: 'p1', url: 'https://img/1.jpg', alt: 'فنجان قهوة' }],
                },
            })
        );

        expect(screen.getByText('أول سطر من النص')).toBeInTheDocument();
        expect(screen.getByText('المقدمة')).toBeInTheDocument();
        expect(screen.getByAltText('فنجان قهوة')).toHaveAttribute('src', 'https://img/1.jpg');
    });

    it('shows the narration arriving before the first section is complete', () => {
        renderView(base({ live: { scriptText: 'هل تعرف أن القهوة' } }));
        expect(screen.getByText('هل تعرف أن القهوة')).toBeInTheDocument();
        expect(screen.queryByText(arGeneration.live.writing)).not.toBeInTheDocument();
    });

    it('says the script is being written while that step runs and nothing has landed yet', () => {
        renderView(base());
        expect(screen.getByText(arGeneration.live.writing)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.live.imagesWaiting)).toBeInTheDocument();
    });

    it('says photos are being picked once the images step is running', () => {
        renderView(
            base({
                steps: [
                    { step: 'context', status: 'done' },
                    { step: 'script', status: 'done' },
                    { step: 'images', status: 'running' },
                    { step: 'voiceover', status: 'pending' },
                    { step: 'sfx', status: 'pending' },
                    { step: 'storyboard', status: 'pending' },
                ],
            })
        );
        expect(screen.getByText(arGeneration.live.imagesPicking)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.live.waiting)).toBeInTheDocument();
    });

    it('falls back to the numbered alt when a photo carries none', () => {
        renderView(base({ live: { images: [{ id: 'p1', url: 'https://img/1.jpg', alt: '' }] } }));
        expect(screen.getByAltText(arGeneration.live.sceneAlt.replace('{index}', '1'))).toBeInTheDocument();
    });

    it('renders every stage with its own status', () => {
        renderView(base());
        expect(screen.getByText(arGeneration.stepStatus.done)).toBeInTheDocument();
        expect(screen.getAllByText(arGeneration.stepStatus.pending).length).toBeGreaterThan(0);
        expect(screen.getByText(arGeneration.steps.script)).toBeInTheDocument();
    });
    it('shows the narration parts as they are recorded, with the newest one to play', () => {
        renderView(base({ live: { audio: { parts: 3, ready: 2, lastUrl: 'https://x/1.mp3', lastSeconds: 3 } } }));

        expect(screen.getByText(/أجزاء جاهزة/)).toBeInTheDocument();
        expect(screen.getByLabelText('التعليق الصوتي كما يُسجَّل')).toHaveAttribute('src', 'https://x/1.mp3');
    });

    it('says the narration is being recorded before the first part lands', () => {
        renderView(
            base({
                steps: [
                    { step: 'context', status: 'done' },
                    { step: 'script', status: 'done' },
                    { step: 'images', status: 'done' },
                    { step: 'voiceover', status: 'running' },
                    { step: 'sfx', status: 'pending' },
                    { step: 'storyboard', status: 'pending' },
                ],
            })
        );

        expect(screen.getByText('جارٍ تسجيل التعليق الصوتي…')).toBeInTheDocument();
    });
});
