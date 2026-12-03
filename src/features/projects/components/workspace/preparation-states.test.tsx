// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';

import { render, renderArabic } from '../../../../../tests/helpers/workspace-intl';
import {
    type PreparationResource,
    type ProjectPreparationState,
} from '@/features/advertisements/types';
import { ContentPreparationPanel } from './content-preparation-panel';
import { GenerateAnimationVideoButton } from './generate-animation-video-button';

const mocks = vi.hoisted(() => ({
    preparation: vi.fn(),
    refetch: vi.fn(),
    retry: vi.fn(),
    start: vi.fn(),
    generate: vi.fn(async (): Promise<unknown> => undefined),
    push: vi.fn(),
}));

vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectPreparation: () => mocks.preparation(),
    useRetryPreparationResource: () => ({ mutate: mocks.retry, isPending: false }),
    useStartPreparation: () => ({ mutate: mocks.start, isPending: false }),
    useGenerateAnimationVideo: () => ({
        mutateAsync: mocks.generate,
        isPending: false,
    }),
}));

vi.mock('../preparation-cost-notice', () => ({
    PreparationCostNotice: () => <div data-testid="preparation-cost-notice" />,
}));

vi.mock('@/i18n/navigation', () => ({
    useRouter: () => ({ push: mocks.push }),
}));

const resource = (
    kind: PreparationResource['kind'],
    overrides: Partial<PreparationResource> = {}
): PreparationResource => ({
    kind,
    label: kind === 'script' ? 'Script' : 'SEO',
    status: 'completed',
    dependsOn: [],
    attempts: 1,
    resultIds: [`${kind}-asset`],
    ...overrides,
});

const state = (
    overrides: Partial<ProjectPreparationState> = {}
): ProjectPreparationState => ({
    id: 'prep-1',
    projectId: 'project-1',
    userId: 'user-1',
    status: 'completed',
    context: {
        title: 'Project',
        idea: 'Idea',
        language: 'ar',
        direction: 'rtl',
        generatedAt: '2026-11-29T00:00:00.000Z',
    },
    contentPackageReady: true,
    progress: { percent: 100, completed: 6, total: 6 },
    resources: [
        resource('script'),
        resource('seo'),
    ],
    updatedAt: '2026-11-29T00:00:00.000Z',
    ...overrides,
});

beforeEach(() => {
    mocks.preparation.mockReset();
    mocks.refetch.mockReset();
    mocks.retry.mockReset();
    mocks.start.mockReset();
    mocks.generate.mockClear();
    mocks.push.mockClear();
});

afterEach(() => {
    cleanup();
});

describe('content preparation UI states', () => {
    it('never-started package shows an explicit generate action, not fake progress (#133)', () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: false,
            data: state({
                status: 'pending',
                contentPackageReady: false,
                progress: { percent: 0, completed: 0, total: 6 },
                resources: [
                    resource('script', { status: 'pending', attempts: 0, resultIds: [] }),
                    resource('seo', { status: 'pending', attempts: 0, resultIds: [] }),
                ],
            }),
            refetch: mocks.refetch,
        });

        render(<ContentPreparationPanel projectId="project-1" role="owner" />);

        expect(screen.getByText('Not started')).toBeVisible();
        const generate = screen.getByRole('button', { name: 'Generate content' });
        fireEvent.click(generate);
        expect(mocks.start).toHaveBeenCalledTimes(1);
        // the cost notice accompanies the action — the charge is never a surprise
        expect(screen.getByTestId('preparation-cost-notice')).toBeTruthy();
    });

    it('shows a retryable fetch error instead of an empty panel', () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: true,
            data: undefined,
            refetch: mocks.refetch,
        });

        render(<ContentPreparationPanel projectId="project-1" role="owner" />);

        expect(screen.getByText('Content preparation could not be loaded.')).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading preparation' }));
        expect(mocks.refetch).toHaveBeenCalledTimes(1);
    });

    it('marks a failed resource as a destructive package state with retry', () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: false,
            data: state({
                contentPackageReady: false,
                status: 'completed',
                progress: { percent: 83, completed: 5, total: 6 },
                resources: [
                    resource('script'),
                    resource('seo', {
                        status: 'failed',
                        errorCode: 'SEO_DOWN',
                        errorMessage: 'provider unavailable',
                    }),
                ],
            }),
            refetch: mocks.refetch,
        });

        render(<ContentPreparationPanel projectId="project-1" role="owner" />);

        expect(screen.getByText('Preparation failed')).toBeVisible();
        expect(screen.getByText(/provider unavailable/)).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Retry resource' }));
        expect(mocks.retry).toHaveBeenCalledWith('seo');
    });

    it('localizes resource labels in Arabic instead of showing wire labels', () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: false,
            data: state({
                resources: [
                    resource('script'),
                    resource('voiceover', { label: 'Voiceover/TTS' }),
                ],
            }),
            refetch: mocks.refetch,
        });

        renderArabic(<ContentPreparationPanel projectId="project-1" role="owner" />);

        expect(screen.getByText('النص')).toBeVisible();
        expect(screen.getByText('التعليق الصوتي')).toBeVisible();
        expect(screen.queryByText('Script')).toBeNull();
        expect(screen.queryByText('Voiceover/TTS')).toBeNull();
    });

    it('keeps a D8-gated package ready and explains the gate on the generate action', () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: false,
            data: state({
                resources: [
                    resource('script'),
                    resource('seo', {
                        status: 'skipped',
                        errorCode: 'AI_VOICE_GATED',
                        label: 'Voiceover/TTS',
                    }),
                ],
            }),
            refetch: mocks.refetch,
        });

        render(<GenerateAnimationVideoButton projectId="project-1" />);

        expect(screen.getByRole('button', { name: 'Generate Animation Video' })).toBeEnabled();
        expect(
            screen.getByText('AI voiceover is gated; the other resources are ready.')
        ).toBeVisible();
    });

    it('opens the standalone advertisement after generation instead of the removed workspace tab', async () => {
        mocks.preparation.mockReturnValue({
            isLoading: false,
            isFetching: false,
            isError: false,
            data: state(),
            refetch: mocks.refetch,
        });
        mocks.generate.mockResolvedValueOnce({
            detail: { advertisement: { id: 'ad-1' } },
        });

        render(<GenerateAnimationVideoButton projectId="project-1" />);
        fireEvent.click(screen.getByRole('button', { name: 'Generate Animation Video' }));

        await waitFor(() => {
            expect(mocks.push).toHaveBeenCalledWith('/advertisements/ad-1');
        });
        expect(mocks.push).not.toHaveBeenCalledWith('/projects/project-1?tab=video');
    });
});
