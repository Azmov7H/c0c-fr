// @vitest-environment jsdom
/**
 * The create surface asks five questions and then narrates the workflow. These
 * tests mount it with the real Arabic catalog so the copy, the disabled submit
 * and the per-step statuses are proven against what a user sees.
 */
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import arGeneration from '../../../../messages/ar/generation.json';
import type { GenerationPhase } from '../hooks/use-generation-run';
import type { VoiceoverCapability } from '../hooks/use-voiceover-capability';
import type { RunProgress } from '../types';
import { GenerationWorkflow } from './generation-workflow';

const mock = vi.hoisted(() => ({
    state: {
        phase: 'idle' as GenerationPhase,
        progress: null as RunProgress | null,
        errorCode: null as string | null,
        start: vi.fn(async () => {}),
        reset: vi.fn(),
    },
    capability: { status: 'loading', enabled: false, locales: [] } as VoiceoverCapability,
}));

vi.mock('../hooks/use-generation-run', () => ({
    useGenerationRun: () => mock.state,
}));

vi.mock('../hooks/use-voiceover-capability', () => ({
    useVoiceoverCapability: () => mock.capability,
}));

vi.mock('./finalize-video', () => ({
    FinalizeVideo: ({ runId }: { runId: string }) => <div data-testid="finalize">{runId}</div>,
}));

const renderWorkflow = () =>
    render(
        <NextIntlClientProvider locale="ar" messages={{ generation: arGeneration }}>
            <GenerationWorkflow />
        </NextIntlClientProvider>
    );

const nameTheProject = (value = 'Launch teaser') =>
    fireEvent.change(screen.getByLabelText(arGeneration.form.nameLabel), { target: { value } });

/** A deployment with narration on and both Arabic and English verified. */
const narrationReady = () => {
    mock.capability = { status: 'ready', enabled: true, locales: ['en-US', 'ar-XA'] };
};

const failedVoiceover = (error: string): RunProgress => ({
    id: 'run-1',
    status: 'failed',
    progress: 55,
    canGenerateVideo: false,
    steps: [
        { step: 'context', status: 'done' },
        { step: 'images', status: 'done' },
        { step: 'script', status: 'done' },
        { step: 'voiceover', status: 'failed', error },
        { step: 'sfx', status: 'pending' },
        { step: 'storyboard', status: 'pending' },
    ],
});

beforeEach(() => {
    mock.state.phase = 'idle';
    mock.state.progress = null;
    mock.state.errorCode = null;
    mock.capability = { status: 'loading', enabled: false, locales: [] };
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('GenerationWorkflow', () => {
    it('renders the Arabic page copy and every input', () => {
        renderWorkflow();
        expect(screen.getByRole('heading', { name: arGeneration.pageHeader.title })).toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.nameLabel)).toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.platformLabel)).toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.durationLabel)).toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.languageLabel)).toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.styleLabel)).toBeInTheDocument();
    });

    it('keeps submit disabled until the project has a name', () => {
        narrationReady();
        renderWorkflow();
        // A language the deployment verified, so only the name is in question.
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });
        const submit = screen.getByRole('button', { name: arGeneration.form.submit });
        expect(submit).toBeDisabled();

        nameTheProject('  Launch teaser  ');
        expect(submit).toBeEnabled();
    });

    it('holds the run back until the deployment has said what it can narrate', () => {
        renderWorkflow();
        nameTheProject();

        // Unknown is not the same as fine: nothing starts before the answer is in.
        expect(screen.getByRole('status')).toHaveTextContent(arGeneration.voiceover.checkingNotice);
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeDisabled();
        expect(mock.state.start).not.toHaveBeenCalled();
    });

    it('holds the run back when the capability check itself failed', () => {
        mock.capability = { status: 'error', enabled: false, locales: [] };
        renderWorkflow();
        nameTheProject();

        expect(screen.getByRole('status')).toHaveTextContent(arGeneration.voiceover.capabilityUnknown);
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeDisabled();
        expect(mock.state.start).not.toHaveBeenCalled();
    });

    it('blocks the run and says narration is off when the deployment has it off', () => {
        mock.capability = { status: 'ready', enabled: false, locales: [] };
        renderWorkflow();
        nameTheProject();

        expect(screen.getByRole('status')).toHaveTextContent(arGeneration.voiceover.disabledNotice);
        // No language choice would help, so no "use another language" button is offered.
        expect(screen.queryByRole('button', { name: /استخدم/ })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeDisabled();
        expect(mock.state.start).not.toHaveBeenCalled();
    });

    it('names the language that cannot be narrated and offers one that can', () => {
        narrationReady();
        renderWorkflow();
        nameTheProject();

        // Arabic (Egypt) stays in the list, labelled as unavailable, and stays the choice.
        expect(screen.getByRole('option', { name: /العربية \(مصر\)/ })).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent(
            arGeneration.voiceover.dialectNotice.replace('{language}', arGeneration.language.arEG)
        );
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeDisabled();

        fireEvent.click(
            screen.getByRole('button', {
                name: arGeneration.voiceover.useVerified.replace('{language}', arGeneration.language.ar),
            })
        );

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.languageLabel)).toHaveValue('ar');
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeEnabled();
    });

    it('keeps an unavailable language visible but unselectable, labelled as such', () => {
        narrationReady();
        renderWorkflow();

        const egyptian = screen.getByRole('option', { name: /العربية \(مصر\)/ }) as HTMLOptionElement;
        expect(egyptian.disabled).toBe(true);
        expect(egyptian.textContent).toContain(arGeneration.language.unavailable);

        // The languages the deployment does report stay selectable and unlabelled.
        const msa = screen.getByRole('option', { name: arGeneration.language.ar }) as HTMLOptionElement;
        const english = screen.getByRole('option', { name: arGeneration.language.en }) as HTMLOptionElement;
        expect(msa.disabled).toBe(false);
        expect(english.disabled).toBe(false);
        expect(msa.textContent).not.toContain(arGeneration.language.unavailable);
    });

    it('labels every language unavailable when the deployment has narration off', () => {
        mock.capability = { status: 'ready', enabled: false, locales: [] };
        renderWorkflow();

        const languageSelect = screen.getByLabelText(arGeneration.form.languageLabel);
        for (const option of within(languageSelect).getAllByRole('option') as HTMLOptionElement[]) {
            expect(option.disabled).toBe(true);
            expect(option.textContent).toContain(arGeneration.language.unavailable);
        }
    });

    it('says nothing when the deployment verified the chosen language', () => {
        narrationReady();
        renderWorkflow();
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'ar' } });
        nameTheProject();

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeEnabled();
    });

    it('starts a run with the five inputs, duration "no limit" included', () => {
        narrationReady();
        renderWorkflow();
        nameTheProject('Launch teaser');
        fireEvent.change(screen.getByLabelText(arGeneration.form.platformLabel), { target: { value: 'tiktok' } });
        fireEvent.change(screen.getByLabelText(arGeneration.form.durationLabel), { target: { value: 'none' } });
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });
        fireEvent.change(screen.getByLabelText(arGeneration.form.styleLabel), { target: { value: 'story' } });

        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.submit }));

        expect(mock.state.start).toHaveBeenCalledWith({
            projectName: 'Launch teaser',
            platform: 'tiktok',
            durationSec: null,
            language: 'en',
            style: 'story',
            videoStyle: 'images',
            captions: true,
        });
    });

    it('sends the optional project text only when the user wrote some', () => {
        narrationReady();
        renderWorkflow();
        nameTheProject();
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.submit }));
        expect(mock.state.start).toHaveBeenCalledWith(expect.not.objectContaining({ idea: expect.anything() }));

        mock.state.start.mockClear();
        fireEvent.change(screen.getByLabelText(arGeneration.form.ideaLabel), { target: { value: ' Open 9 to 6 ' } });
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.submit }));
        expect(mock.state.start).toHaveBeenCalledWith(expect.objectContaining({ idea: 'Open 9 to 6' }));
    });

    it('sends the style the user picked, and defaults to images', () => {
        narrationReady();
        renderWorkflow();
        nameTheProject();

        const radioFor = (value: string) =>
            screen.getAllByRole('radio').find((radio) => (radio as HTMLInputElement).value === value)!;
        const images = radioFor('images');
        const animation = radioFor('animation');
        expect(images).toBeChecked();

        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });
        fireEvent.click(animation);
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.submit }));

        expect(mock.state.start).toHaveBeenCalledWith(
            expect.objectContaining({ videoStyle: 'animation' })
        );
    });

    it('sends captions off when the user turns the band off', () => {
        narrationReady();
        renderWorkflow();
        nameTheProject();
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });

        const toggle = screen.getByLabelText(new RegExp(arGeneration.captions.label));
        expect(toggle).toBeChecked();
        fireEvent.click(toggle);
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.submit }));

        expect(mock.state.start).toHaveBeenCalledWith(expect.objectContaining({ captions: false }));
    });

    it('offers all three styles with a hint each', () => {
        narrationReady();
        renderWorkflow();

        for (const style of ['images', 'animation', 'hybrid'] as const) {
            expect(
                screen.getAllByRole('radio').some((radio) => (radio as HTMLInputElement).value === style)
            ).toBe(true);
            expect(screen.getByText(arGeneration.videoStyle[style].hint)).toBeInTheDocument();
            expect(screen.getByText(arGeneration.videoStyle[style].label)).toBeInTheDocument();
        }
    });

    it('shows the workflow progress with each step status', () => {
        narrationReady();
        mock.state.phase = 'running';
        mock.state.progress = {
            id: 'run-1',
            status: 'running',
            progress: 42,
            canGenerateVideo: false,
            steps: [
                { step: 'context', status: 'done' },
                { step: 'images', status: 'failed', error: 'VOICE_LOCALE_UNSUPPORTED: ar-EG' },
                { step: 'script', status: 'running' },
                { step: 'voiceover', status: 'pending' },
                { step: 'render', status: 'paused' },
            ],
        };
        renderWorkflow();

        expect(screen.getByText(arGeneration.progress.title)).toBeInTheDocument();
        expect(screen.getByText('اكتمل 42%')).toBeInTheDocument();
        expect(screen.getByText(arGeneration.steps.context)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.stepStatus.done)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.stepStatus.failed)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.stepStatus.running)).toBeInTheDocument();
        expect(screen.getByText(arGeneration.stepStatus.pending)).toBeInTheDocument();
        // An unknown step or status keeps its wire code instead of vanishing.
        expect(screen.getByText('render')).toBeInTheDocument();
        expect(screen.getByText('paused')).toBeInTheDocument();
    });

    it('explains a refused voiceover in Arabic and keeps the code as the reference', () => {
        narrationReady();
        mock.state.phase = 'failed';
        mock.state.progress = failedVoiceover(
            'VOICE_LOCALE_UNSUPPORTED: ar-EG is not a verified voice locale (verified: en-US, ar-XA)'
        );
        renderWorkflow();

        // The heading stops claiming the video is being generated.
        expect(screen.getByRole('heading', { name: arGeneration.progress.titleFailed })).toBeInTheDocument();
        expect(screen.queryByText(arGeneration.progress.title)).not.toBeInTheDocument();

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(arGeneration.steps.voiceover);
        expect(alert).toHaveTextContent(
            arGeneration.errors.voiceLocaleUnsupported.replace('{language}', arGeneration.language.arEG)
        );
        // The backend's English prose is gone; the code stays as the reference.
        expect(alert).toHaveTextContent('VOICE_LOCALE_UNSUPPORTED');
        expect(alert).not.toHaveTextContent('is not a verified voice locale');
        // The generic "try again" line is not repeated under a specific reason.
        expect(alert).not.toHaveTextContent(arGeneration.errors.runFailed);
        expect(alert).not.toHaveTextContent(/حاول مرة أخرى/);
        // No second, duplicate "use another language" button inside the failure.
        expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    });

    it('explains a deployment-wide narration gate without blaming the language', () => {
        mock.capability = { status: 'ready', enabled: false, locales: [] };
        mock.state.phase = 'failed';
        mock.state.progress = failedVoiceover('AI_VOICE_GATED: narration is off');
        renderWorkflow();

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(arGeneration.errors.voiceoverDisabled);
        expect(alert).toHaveTextContent('AI_VOICE_GATED');
    });

    it('falls back to the generic wording when the failing step gives no reason', () => {
        narrationReady();
        mock.state.phase = 'failed';
        mock.state.errorCode = null;
        mock.state.progress = {
            id: 'run-1',
            status: 'failed',
            progress: 70,
            canGenerateVideo: false,
            steps: [
                { step: 'context', status: 'done' },
                { step: 'images', status: 'failed' },
            ],
        };
        renderWorkflow();

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(arGeneration.errors.runFailed);
        expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    });

    it('announces a failed start and offers a restart', () => {
        narrationReady();
        mock.state.phase = 'failed';
        mock.state.errorCode = 'QUOTA_EXCEEDED';
        renderWorkflow();

        expect(screen.getByRole('alert')).toHaveTextContent(arGeneration.errors.startFailed);
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.restart }));
        expect(mock.state.reset).toHaveBeenCalled();
    });

    it.each([
        ['RUN_PLATFORM_UNSUPPORTED', 'platformUnsupported'],
        ['RUN_ASPECT_UNSUPPORTED', 'aspectUnsupported'],
        ['RUN_LANGUAGE_UNSUPPORTED', 'languageUnsupported'],
        ['VOICE_LOCALE_UNSUPPORTED', 'voiceLocaleUnsupportedEarly'],
        ['AI_VOICE_GATED', 'voiceoverDisabledEarly'],
        ['VOICE_PROVIDER_UNAVAILABLE', 'voiceUnavailableEarly'],
    ] as const)('names a start refused with %s, saying the run did not start', (code, key) => {
        narrationReady();
        mock.state.phase = 'failed';
        mock.state.errorCode = code;
        renderWorkflow();
        const message = arGeneration.errors[key];
        // Placeholders are filled with the user's own choice, never a different platform or language.
        const prefix = message.split(/\{[^}]+\}/).sort((a, b) => b.length - a.length)[0].trim();
        expect(within(screen.getByRole('alert')).getByText((text) => text.includes(prefix))).toBeInTheDocument();
        expect(screen.queryByText(arGeneration.errors.startFailed)).not.toBeInTheDocument();
    });

    it('offers the finalize step only when the run is ready, and never renders by itself', () => {
        narrationReady();
        mock.state.phase = 'running';
        mock.state.progress = { id: 'run-7', status: 'running', progress: 50, canGenerateVideo: false, steps: [] };
        const view = renderWorkflow();
        expect(screen.queryByTestId('finalize')).not.toBeInTheDocument();
        view.unmount();

        mock.state.phase = 'ready';
        mock.state.progress = { id: 'run-7', status: 'ready', progress: 100, canGenerateVideo: true, steps: [] };
        renderWorkflow();
        expect(screen.getByTestId('finalize')).toHaveTextContent('run-7');
    });
});
