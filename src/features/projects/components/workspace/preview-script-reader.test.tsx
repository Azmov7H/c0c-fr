// @vitest-environment jsdom
/**
 * The readable script exists because the owner asked to read the narration
 * before exporting. A review grid of thumbnails and badges is not readable, so
 * this pins the parts that make it one: the spoken line at reading size, small
 * scene markers, the per-scene player and the full narration track.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import en from '../../../../../messages/en/workspace.json';
import { PreviewScriptReader } from './preview-script-reader';

const renderReader = (props: Parameters<typeof PreviewScriptReader>[0]) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ workspace: en }}>
            <PreviewScriptReader {...props} />
        </NextIntlClientProvider>
    );

describe('PreviewScriptReader', () => {
    it('reads the spoken line of every scene in order', () => {
        renderReader({
            scenes: [
                { order: 1, text: 'كان في مرة سلعوة في الصعيد.', durationSeconds: 6 },
                { order: 2, text: 'الناس كانوا بيخافوا يخرجوا بالليل.', durationSeconds: 7 },
            ],
        });

        const article = screen.getByRole('article', { name: /readable script/i });
        const paragraphs = Array.from(article.querySelectorAll('p'));
        expect(paragraphs.map((node) => node.textContent)).toEqual([
            'كان في مرة سلعوة في الصعيد.',
            'الناس كانوا بيخافوا يخرجوا بالليل.',
        ]);
        expect(screen.getByText('Scene 1')).toBeTruthy();
        expect(screen.getByText('Scene 2')).toBeTruthy();
    });

    it('plays each scene voice and the whole narration when they exist', () => {
        renderReader({
            scenes: [
                {
                    order: 1,
                    text: 'First line.',
                    voiceStatus: 'ready',
                    voiceUrl: 'https://cdn.example.com/scene-1.mp3',
                },
            ],
            narrationUrl: 'https://cdn.example.com/part-1.mp3',
            narrationParts: 32,
        });

        expect(screen.getByLabelText('Play the full narration')).toBeTruthy();
        expect(screen.getByLabelText('Scene 1 narration')).toBeTruthy();
        expect(screen.getByText(/32 parts/)).toBeTruthy();
        expect(screen.getByText('Ready')).toBeTruthy();
    });

    it('says a scene has no spoken text instead of leaving a blank line', () => {
        renderReader({ scenes: [{ order: 1, text: '   ' }] });
        expect(screen.getByText('This scene has no spoken text yet.')).toBeTruthy();
    });
});
