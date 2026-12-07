// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import { NarrationWaveform } from './narration-waveform';

afterEach(() => {
    cleanup();
});

describe('NarrationWaveform', () => {
    it('says the recording could not be read when the browser has no audio decoder', () => {
        // jsdom has no AudioContext, the same situation as a browser that cannot decode the file:
        // the panel has to say so rather than sit on a spinner forever.
        render(<NarrationWaveform src="/narration.mp3" />);
        expect(screen.getByTestId('narration-waveform-error')).toBeTruthy();
    });
});
