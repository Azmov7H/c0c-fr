// @vitest-environment jsdom
// D8-safe voice panel: option arrays originate from the backend probe only.
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enAdvertisements from '../../../../messages/en/advertisements.json';
import { projectsService } from '@/features/projects/services/projects.service';
import { detailFixture } from '../../../../tests/helpers/advertisements';
import type { VoiceoverRecord } from '../types';
import { VoicePanel } from './voice-panel';

const mocks = vi.hoisted(() => ({
    generateMutate: vi.fn(),
    setMutate: vi.fn(),
    options: vi.fn(),
}));

vi.mock('../hooks/use-advertisements', () => ({
    useGenerateVoice: () => ({ isPending: false, error: null, mutate: mocks.generateMutate }),
    useSetVoice: () => ({ isPending: false, error: null, mutate: mocks.setMutate }),
    useVoiceoverOptions: () => ({ data: mocks.options(), isPending: false, error: null }),
}));

vi.mock('./gate-error', () => ({ GateError: () => null }));

/** The dialect the script was written for, as the project record carries it. */
const projectState = vi.hoisted(() => ({ dialect: undefined as string | undefined }));
vi.mock('@/features/projects/hooks/use-projects', () => ({
    useProject: () => ({
        data: projectState.dialect ? { dialect: projectState.dialect } : undefined,
    }),
}));

type OptionsSnapshot = Awaited<ReturnType<typeof projectsService.getConfigurationOptions>>;

const disabledOptions = (): OptionsSnapshot => ({
        platforms: [],
        contentFormats: [],
        languages: [],
        voiceGenders: [],
        dialects: [],
        durationSeconds: { min: 15, max: 3600 },
        voiceNote: 'D8 blocked',
        speech: {
            enabled: false,
            provider: null,
            model: null,
            locales: [],
            voices: [],
            maxCharsPerSegment: 0,
            note: 'D8 blocked',
        },
});

const enabledOptions = (): OptionsSnapshot => ({
        ...disabledOptions(),
        speech: {
            enabled: true,
            provider: 'nvidia-audio',
            model: 'nvidia/magpie-tts-multilingual',
            locales: [
                { code: 'ar-XA', language: 'ar', dialectId: 'msa', dialectLabel: 'Modern Standard Arabic' },
                { code: 'en-US', language: 'en' },
            ],
            voices: [
                { id: 'Magpie-Multilingual.AR-XA.Sofia', locale: 'ar-XA' },
                { id: 'Magpie-Multilingual.EN-US.Aria', locale: 'en-US', style: 'Calm' },
            ],
            maxCharsPerSegment: 1500,
            note: 'verified',
        },
    });

const edgeOptions = (): OptionsSnapshot => ({
    ...disabledOptions(),
    speech: {
        enabled: true,
        provider: 'edge-tts',
        model: 'edge-read-aloud',
        locales: [
            { code: 'ar-EG', language: 'ar', dialectId: 'egyptian', dialectLabel: 'Egyptian Arabic' },
            { code: 'ar-XA', language: 'ar', dialectId: 'msa', dialectLabel: 'Modern Standard Arabic' },
        ],
        voices: [
            { id: 'ar-EG-ShakirNeural', locale: 'ar-EG', gender: 'male' },
            { id: 'ar-EG-SalmaNeural', locale: 'ar-EG', gender: 'female' },
            { id: 'ar-SA-HamedNeural', locale: 'ar-XA', gender: 'male' },
        ],
        maxCharsPerSegment: 1500,
        note: 'Edge read-aloud',
    },
});

const partialVoiceover: VoiceoverRecord = {
    projectId: 'project-1',
    advertisementId: 'ad-1',
    scriptHash: 'hash',
    language: 'ar',
    locale: 'ar-XA',
    voiceId: 'Magpie-Multilingual.AR-XA.Sofia',
    provider: 'nvidia-audio',
    model: 'nvidia/magpie-tts-multilingual',
    format: 'wav',
    sampleRateHz: 22050,
    durationSec: 0,
    fileUrl: '',
    publicId: '',
    status: 'partial',
    segments: [
        {
            id: 'segment-1',
            index: 0,
            text: 'نص',
            charStart: 0,
            charEnd: 2,
            sha256: 'sha',
            status: 'completed',
            attempts: 1,
        },
        {
            id: 'segment-2',
            index: 1,
            text: 'نص آخر',
            charStart: 2,
            charEnd: 8,
            sha256: 'sha2',
            status: 'failed',
            attempts: 1,
            error: '429',
        },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
};

const renderPanel = (voiceover: VoiceoverRecord | null = null, audio = false) =>
    render(
        <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
            <VoicePanel
                detail={detailFixture({
                    advertisement: {
                        ...detailFixture().advertisement,
                        voiceover,
                    },
                    audio: audio
                        ? {
                              id: 'audio-1',
                              fileUrl: 'https://res.cloudinary.com/demo/voiceover.wav',
                              durationSeconds: 12,
                              format: 'wav',
                              source: 'generated',
                          }
                        : null,
                })}
                canEdit
            />
        </NextIntlClientProvider>
    );

beforeEach(() => {
    mocks.generateMutate.mockReset();
    mocks.setMutate.mockReset();
    mocks.options.mockReset();
    mocks.options.mockImplementation(disabledOptions);
    projectState.dialect = undefined;
});

afterEach(() => {
    cleanup();
});

describe('capability-driven voice panel', () => {
    it('reads a provider-prefixed voice id as a name, not as an id', async () => {
        const options = edgeOptions();
        mocks.options.mockImplementation(() => ({
            ...options,
            speech: {
                ...options.speech,
                locales: [
                    {
                        code: 'ar-XA',
                        language: 'ar',
                        dialectId: 'msa',
                        dialectLabel: 'Modern Standard Arabic',
                    },
                ],
                voices: [{ id: 'Magpie-Multilingual.AR-XA.Sofia', locale: 'ar-XA' }],
            },
        }));
        renderPanel();
        const voice = (await screen.findByLabelText('Verified voice')) as HTMLSelectElement;
        const text = Array.from(voice.options).map((option) => option.textContent ?? '').join(' | ');
        expect(text).toContain('Sofia');
        expect(text).not.toContain('Magpie');
    });

    it('says when the stored narration mixes voices instead of naming one', async () => {
        mocks.options.mockImplementation(edgeOptions);
        renderPanel({ ...partialVoiceover, status: 'completed', mixedVoices: true });
        const note = await screen.findByTestId('stored-mixed');
        expect(note.textContent).toContain('mixes voices');
    });

    it('preselects the default voice the payload names, even when it is not the male one', async () => {
        const options = edgeOptions();
        mocks.options.mockImplementation(() => ({
            ...options,
            speech: {
                ...options.speech,
                locales: options.speech.locales.map((locale) =>
                    locale.code === 'ar-EG'
                        ? { ...locale, defaultVoiceId: 'ar-EG-SalmaNeural' }
                        : locale
                ),
            },
        }));
        renderPanel();
        const voice = (await screen.findByLabelText('Verified voice')) as HTMLSelectElement;
        expect(voice.value).toBe('ar-EG-SalmaNeural');
    });

    it('keeps locale and voice pickers visible but disabled, with Egyptian Arabic labelled unavailable, while D8 is blocked', async () => {
        renderPanel();
        expect(await screen.findByText('D8 blocked')).toBeTruthy();
        const locale = screen.getByLabelText('Verified locale') as HTMLSelectElement;
        expect(locale.disabled).toBe(true);
        expect((screen.getByLabelText('Verified voice') as HTMLSelectElement).disabled).toBe(true);
        expect(screen.getByRole('option', { name: 'Egyptian Arabic — unavailable' })).toBeTruthy();
        expect(locale.value).toBe('');
        expect(document.body.innerHTML).not.toMatch(/gender|style/i);

        fireEvent.click(screen.getByRole('button', { name: 'Generate AI narration' }));
        expect(mocks.generateMutate).toHaveBeenCalledWith({});
    });

    it('shows only provider-verified locales and voices when capabilities exist', async () => {
        mocks.options.mockImplementation(enabledOptions);
        renderPanel();

        const locale = await screen.findByLabelText('Verified locale');
        fireEvent.change(locale, { target: { value: 'en-US' } });
        const voice = screen.getByLabelText('Verified voice') as HTMLSelectElement;
        expect([...voice.options].map((option) => option.value)).toEqual([
            'Magpie-Multilingual.EN-US.Aria',
        ]);

        fireEvent.click(screen.getByRole('button', { name: 'Generate AI narration' }));
        expect(mocks.generateMutate).toHaveBeenCalledWith({
            language: 'en',
            locale: 'en-US',
            voiceId: 'Magpie-Multilingual.EN-US.Aria',
        });
    });

    it('falls back to the generation-flow narration track for playback', async () => {
        mocks.options.mockImplementation(disabledOptions);
        render(
            <NextIntlClientProvider locale="en" messages={{ advertisements: enAdvertisements }}>
                <VoicePanel detail={detailFixture()} playbackUrl="https://res.cloudinary.com/demo/gen-narration.wav" canEdit />
            </NextIntlClientProvider>
        );

        expect(await screen.findByLabelText('Narration playback')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/gen-narration.wav'
        );
    });

    it('plays the durable narration and retries only failed segments', async () => {
        mocks.options.mockImplementation(enabledOptions);
        renderPanel(partialVoiceover, true);

        expect(screen.getByLabelText('Narration playback')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/voiceover.wav'
        );
        expect(screen.getByText('Generated 1 of 2 segments.')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Retry segment 2' }));
        expect(mocks.generateMutate).toHaveBeenCalledWith({
            language: 'ar',
            locale: 'ar-XA',
            dialect: 'msa',
            voiceId: 'Magpie-Multilingual.AR-XA.Sofia',
            retrySegmentId: 'segment-2',
        });
    });

    it('names each voice with the gender the provider states', async () => {
        mocks.options.mockImplementation(edgeOptions);
        renderPanel();

        const voice = (await screen.findByLabelText('Verified voice')) as HTMLSelectElement;
        expect([...voice.options].map((option) => option.textContent)).toEqual([
            'Shakir — male voice',
            'Salma — female voice',
        ]);
    });

    it('defaults an Egyptian script to the male voice and says how it reads', async () => {
        mocks.options.mockImplementation(edgeOptions);
        projectState.dialect = 'egyptian';
        renderPanel();

        const voice = (await screen.findByLabelText('Verified voice')) as HTMLSelectElement;
        expect(voice.value).toBe('ar-EG-ShakirNeural');
        expect(screen.getByRole('note').textContent).toBe('This reads the script in Egyptian Arabic.');

        fireEvent.click(screen.getByRole('button', { name: 'Generate AI narration' }));
        expect(mocks.generateMutate).toHaveBeenCalledWith({
            language: 'ar',
            locale: 'ar-EG',
            dialect: 'egyptian',
            voiceId: 'ar-EG-ShakirNeural',
        });
    });

    it('warns plainly when the picked voice does not match the script dialect', async () => {
        mocks.options.mockImplementation(edgeOptions);
        projectState.dialect = 'egyptian';
        renderPanel();

        fireEvent.change(await screen.findByLabelText('Verified locale'), {
            target: { value: 'ar-XA' },
        });
        expect(screen.getByRole('status').textContent).toBe(
            'The script is in Egyptian Arabic. A Modern Standard Arabic voice reads it formally, like a news reader, not the way it was written.'
        );
    });

    it('keeps an explicit voice pick when the stored narration used another one', async () => {
        mocks.options.mockImplementation(edgeOptions);
        projectState.dialect = 'egyptian';
        renderPanel({ ...partialVoiceover, locale: 'ar-EG', voiceId: 'ar-EG-SalmaNeural' });

        const voice = (await screen.findByLabelText('Verified voice')) as HTMLSelectElement;
        expect(voice.value).toBe('ar-EG-SalmaNeural');
        fireEvent.change(voice, { target: { value: 'ar-EG-ShakirNeural' } });
        fireEvent.click(screen.getByRole('button', { name: 'Generate AI narration' }));
        expect(mocks.generateMutate).toHaveBeenCalledWith(
            expect.objectContaining({ voiceId: 'ar-EG-ShakirNeural' })
        );
    });
});
