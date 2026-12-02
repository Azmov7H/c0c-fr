import { describe, expect, it } from 'vitest';

import { checkVoiceFileBasics } from './voice-file';

describe('checkVoiceFileBasics', () => {
    it('accepts the supported audio types under the size limit', () => {
        for (const name of ['a.mp3', 'a.WAV', 'a.m4a', 'a.ogg']) {
            expect(checkVoiceFileBasics({ name, size: 1000 })).toBeNull();
        }
    });
    it('refuses other types and oversize files', () => {
        expect(checkVoiceFileBasics({ name: 'a.exe', size: 10 })).toBe('type');
        expect(checkVoiceFileBasics({ name: 'a.mp3', size: 21 * 1024 * 1024 })).toBe('size');
    });
});
