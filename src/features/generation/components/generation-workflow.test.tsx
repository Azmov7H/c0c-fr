// @vitest-environment jsdom
/**
 * The create surface asks five questions and then narrates the workflow. These
 * tests mount it with the real Arabic catalog so the copy, the disabled submit
 * and the per-step statuses are proven against what a user sees.
 */
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
        const submit = screen.getByRole('button', { name: arGeneration.form.submit });
        expect(submit).toBeDisabled();

        fireEvent.change(screen.getByLabelText(arGeneration.form.nameLabel), {
            target: { value: '  Launch teaser  ' },
        });
        expect(submit).toBeEnabled();
    });

    it('starts a run with the five inputs, duration "no limit" included', () => {
        renderWorkflow();
        fireEvent.change(screen.getByLabelText(arGeneration.form.nameLabel), {
            target: { value: 'Launch teaser' },
        });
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
        // A refused step shows the backend's own reason, not just "failed".
        expect(screen.getByText('VOICE_LOCALE_UNSUPPORTED: ar-EG')).toBeInTheDocument();
    });

    it('announces a failed run and offers a restart', () => {
        mock.state.phase = 'failed';
        mock.state.errorCode = 'QUOTA_EXCEEDED';
        renderWorkflow();

        expect(screen.getByRole('alert')).toHaveTextContent(arGeneration.errors.startFailed);
        fireEvent.click(screen.getByRole('button', { name: arGeneration.form.restart }));
        expect(mock.state.reset).toHaveBeenCalled();
    });

    it('uses the mid-run wording when a step failed after the run started', () => {
        mock.state.phase = 'failed';
        mock.state.errorCode = null;
        renderWorkflow();
        expect(screen.getByRole('alert')).toHaveTextContent(arGeneration.errors.runFailed);
    });
});
