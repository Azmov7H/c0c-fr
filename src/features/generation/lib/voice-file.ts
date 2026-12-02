import { VOICE_UPLOAD_EXTENSIONS, VOICE_UPLOAD_MAX_BYTES, VOICE_UPLOAD_MAX_SECONDS } from '../types';

export type VoiceFileProblem = 'type' | 'size' | 'duration' | 'unreadable';

export const voiceFileExtension = (name: string): string => name.split('.').pop()?.toLowerCase() ?? '';

/** Cheap checks that need no decoding: extension and size. */
export function checkVoiceFileBasics(file: { name: string; size: number }): VoiceFileProblem | null {
    if (!(VOICE_UPLOAD_EXTENSIONS as readonly string[]).includes(voiceFileExtension(file.name))) return 'type';
    if (file.size > VOICE_UPLOAD_MAX_BYTES) return 'size';
    return null;
}

/** Reads the audio length in whole seconds in the browser. Resolves null when the file cannot be decoded. */
export function readAudioDuration(file: File): Promise<number | null> {
    return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const audio = new Audio();
        const done = (value: number | null) => {
            URL.revokeObjectURL(url);
            resolve(value);
        };
        audio.preload = 'metadata';
        audio.onloadedmetadata = () =>
            done(Number.isFinite(audio.duration) && audio.duration > 0 ? Math.ceil(audio.duration) : null);
        audio.onerror = () => done(null);
        audio.src = url;
    });
}

/** Full check: basics, then a readable length no longer than the limit. */
export async function validateVoiceFile(
    file: File
): Promise<{ problem: VoiceFileProblem } | { problem: null; durationSeconds: number }> {
    const basic = checkVoiceFileBasics(file);
    if (basic) return { problem: basic };
    const durationSeconds = await readAudioDuration(file);
    if (durationSeconds === null) return { problem: 'unreadable' };
    if (durationSeconds > VOICE_UPLOAD_MAX_SECONDS) return { problem: 'duration' };
    return { problem: null, durationSeconds };
}
