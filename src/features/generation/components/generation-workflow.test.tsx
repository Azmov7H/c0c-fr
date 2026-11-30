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
}));

vi.mock('../hooks/use-generation-run', () => ({
    useGenerationRun: () => mock.state,
}));

const renderWorkflow = () =>
    render(
        <NextIntlClientProvider locale="ar" messages={{ generation: arGeneration }}>
            <GenerationWorkflow />
        </NextIntlClientProvider>
    );

const nameTheProject = (value = 'Launch teaser') =>
    fireEvent.change(screen.getByLabelText(arGeneration.form.nameLabel), { target: { value } });

beforeEach(() => {
    mock.state.phase = 'idle';
    mock.state.progress = null;
    mock.state.errorCode = null;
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
        renderWorkflow();
        // A language with a verified voice, so only the name is in question here.
        fireEvent.change(screen.getByLabelText(arGeneration.form.languageLabel), { target: { value: 'en' } });
        const submit = screen.getByRole('button', { name: arGeneration.form.submit });
        expect(submit).toBeDisabled();

        nameTheProject('  Launch teaser  ');
        expect(submit).toBeEnabled();
    });

    it('says before submission that Egyptian narration is not ready, and keeps the choice', () => {
        renderWorkflow();
        // Arabic (Egypt) is the default: the notice has to be there without a click.
        expect(screen.getByRole('status')).toHaveTextContent(
            arGeneration.voiceover.unverifiedNotice.replace('{language}', arGeneration.language.arEG)
        );
        // The option itself is untouched — the user asked for Egyptian, not MSA.
        expect(screen.getByRole('option', { name: arGeneration.language.arEG })).toBeInTheDocument();

        nameTheProject();
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeDisabled();
        expect(mock.state.start).not.toHaveBeenCalled();
    });

    it('switches to a verified voice from the notice and then allows the run', () => {
        renderWorkflow();
        nameTheProject();

        fireEvent.click(screen.getByRole('button', { name: arGeneration.voiceover.useVerified }));

        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        expect(screen.getByLabelText(arGeneration.form.languageLabel)).toHaveValue('ar');
        expect(screen.getByRole('button', { name: arGeneration.form.submit })).toBeEnabled();
    });

    it('starts a run with the five inputs, duration "no limit" included', () => {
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
        });
    });

    it('shows the workflow progress with each step status', () => {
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
        mock.state.phase = 'failed';
        mock.state.progress = {
            id: 'run-1',
            status: 'failed',
            progress: 55,
            canGenerateVideo: false,
            steps: [
                { step: 'context', status: 'done' },
                { step: 'images', status: 'done' },
                { step: 'script', status: 'done' },
                {
                    step: 'voiceover',
                    status: 'failed',
                    error: 'VOICE_LOCALE_UNSUPPORTED: ar-EG is not a verified voice locale (verified: en-US, ar-XA)',
                },
                { step: 'sfx', status: 'pending' },
                { step: 'storyboard', status: 'pending' },
            ],
        };
        renderWorkflow();

        // The heading stops claiming the video is being generated.
        expect(screen.getByRole('heading', { name: arGeneration.progress.titleFailed })).toBeInTheDocument();
        expect(screen.queryByText(arGeneration.progress.title)).not.toBeInTheDocument();

        const alert = screen.getByRole('alert');
        // Which step stopped, then a wrapped Arabic explanation naming the language…
        expect(alert).toHaveTextContent(arGeneration.steps.voiceover);
        expect(alert).toHaveTextContent(
            arGeneration.errors.voiceLocaleUnsupported.replace('{language}', arGeneration.language.arEG)
        );
        // …the backend's English prose is gone, the code stays as the reference.
        expect(alert).toHaveTextContent('VOICE_LOCALE_UNSUPPORTED');
        expect(alert).not.toHaveTextContent('is not a verified voice locale');
        // The generic "try again" line is not repeated under a specific reason.
        expect(alert).not.toHaveTextContent(arGeneration.errors.runFailed);
        // The way out is offered once, in the notice above the form, not as a
        // second identical button inside the failure and never as a blind retry.
        expect(screen.getAllByRole('button', { name: arGeneration.voiceover.useVerified })).toHaveLength(1);
        expect(alert).not.toHaveTextContent(/حاول مرة أخرى/);
    });

    it('falls back to the generic wording when the failing step gives no reason', () => {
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
        expect(within(alert).queryByRole('button', { name: arGeneration.voiceover.useVerified })).not.toBeInTheDocument();
    });

    it('announces a failed start and offers a restart', () => {
        mock.state.phase = 'failed';
        mock.state.errorCode = 'QUOTA_EXCEEDED';
        renderWorkflow();

        expect(screen.getByRole('alert')).toHaveTextContent(arGeneration.errors.startFailed);
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.restart }));
        expect(mock.state.reset).toHaveBeenCalled();
    });
});
