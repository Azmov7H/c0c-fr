// @vitest-environment jsdom
/**
 * WP5 — the Audio destination is scene-aware and contract-bound. It reads the
 * approved script and stored voiceover segments; it never copies the local
 * mood radio or the voice-message composer into this destination.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';

import type { VoiceoverRecord } from '@/features/advertisements/types';
import { render } from '../../../../../tests/helpers/workspace-intl';
import { AudioTab } from './audio-tab';

const mocks = vi.hoisted(() => ({
    detail: null as Record<string, unknown> | null,
    scripts: [] as Array<Record<string, unknown>>,
    audio: [] as Array<Record<string, unknown>>,
    voiceProps: {} as Record<string, unknown>,
}));

vi.mock('@/features/advertisements/hooks/use-advertisements', () => ({
    useProjectVideo: () => ({ data: mocks.detail, isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/features/scripts/hooks/use-scripts', () => ({
    useProjectScripts: () => ({ data: mocks.scripts, isLoading: false }),
}));
vi.mock('@/features/audio/hooks/use-audio', () => ({
    useProjectAudio: () => ({ data: mocks.audio, isLoading: false }),
}));
vi.mock('@/features/advertisements/components/voice-panel', () => ({
    VoicePanel: (props: Record<string, unknown>) => {
        mocks.voiceProps = props;
        return (
            <div data-testid="voice-panel">
                <button type="button" disabled={props.canGenerateMissing === false}>
                    {String(props.generateLabel ?? 'generate')}
                </button>
            </div>
        );
    },
}));

const sections = [
    {
        order: 1,
        label: 'scene',
        content: 'first caption',
        narration: 'first narration',
        durationSeconds: 3,
        transition: 'cut',
    },
    {
        order: 2,
        label: 'scene',
        content: 'second caption',
        narration: 'second narration',
        durationSeconds: 4,
        transition: 'fade',
    },
    {
        order: 3,
        label: 'scene',
        content: 'third caption',
        narration: 'third narration',
        durationSeconds: 5,
        transition: 'dissolve',
    },
];

const voiceover = (segments: VoiceoverRecord['segments']): VoiceoverRecord =>
    ({
        projectId: 'p1',
        advertisementId: 'ad1',
        scriptId: 's1',
        scriptVersion: 7,
        scriptHash: 'server-hash',
        language: 'ar',
        locale: 'ar-XA',
        voiceId: 'v1',
        provider: 'nvidia-audio',
        model: 'model',
        format: 'wav',
        sampleRateHz: 22050,
        durationSec: 3,
        fileUrl: 'https://res.cloudinary.com/demo/full.wav',
        publicId: 'full',
        status: 'partial',
        segments,
        createdAt: '2026-11-28T00:00:00.000Z',
        updatedAt: '2026-11-28T00:00:00.000Z',
    }) as VoiceoverRecord;

const segment = (
    id: string,
    index: number,
    text: string,
    status: VoiceoverRecord['segments'][number]['status'],
    fileUrl?: string
) =>
    ({
        id,
        index,
        text,
        charStart: 0,
        charEnd: text.length,
        sha256: `sha-${id}`,
        status,
        fileUrl,
        durationSec: fileUrl ? 3 : undefined,
        attempts: 1,
    }) as VoiceoverRecord['segments'][number];

const setDetail = (record: VoiceoverRecord | null) => {
    mocks.detail = {
        detail: {
            advertisement: {
                id: 'ad1',
                projectId: 'p1',
                voiceSource: 'generated',
                voiceover: record,
            },
            script: { id: 's1', sections, updatedAt: '2026-11-28T00:00:00.000Z' },
            audio: null,
        },
    };
};

beforeEach(() => {
    mocks.scripts = [
        {
            id: 's-old',
            projectId: 'p1',
            sections: [{ order: 1, label: 'scene', content: 'old', narration: 'old narration' }],
            version: 1,
            isDeleted: false,
            createdAt: '2026-11-20T00:00:00.000Z',
            updatedAt: '2026-11-20T00:00:00.000Z',
        },
        {
            id: 's1',
            projectId: 'p1',
            sections,
            version: 4,
            isDeleted: false,
            createdAt: '2026-11-28T00:00:00.000Z',
            updatedAt: '2026-11-28T00:00:00.000Z',
        },
    ];
    mocks.audio = [];
    mocks.voiceProps = {};
});

describe('WP5 project Audio destination', () => {
    it('derives scene narration from the newest non-deleted script and shows stored segment state', async () => {
        setDetail(
            voiceover([
                segment('seg-1', 0, 'first narration', 'completed', 'https://res.cloudinary.com/demo/1.wav'),
                segment('seg-2', 1, 'second narration', 'failed'),
            ])
        );
        render(<AudioTab projectId="p1" role="owner" />);

        expect(await screen.findByText('Scene 1')).toBeVisible();
        expect(screen.getByText('first narration')).toBeVisible();
        expect(screen.getByText('second narration')).toBeVisible();
        expect(screen.getByText('third narration')).toBeVisible();
        expect(screen.getByText('Ready')).toBeVisible();
        expect(screen.getByText('Failed')).toBeVisible();
        expect(screen.getByText('Missing')).toBeVisible();
        expect(screen.getByLabelText('Scene 1 narration')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/1.wav'
        );
        expect(screen.getByText('Stored version 7')).toBeVisible();
        expect(mocks.voiceProps.canGenerateMissing).toBe(true);
    });

    it('does not offer to regenerate when every stored segment is complete and current', async () => {
        setDetail(
            voiceover([
                segment('seg-1', 0, 'first narration', 'completed', 'https://res.cloudinary.com/demo/1.wav'),
                segment('seg-2', 1, 'second narration', 'completed', 'https://res.cloudinary.com/demo/2.wav'),
                segment('seg-3', 2, 'third narration', 'completed', 'https://res.cloudinary.com/demo/3.wav'),
            ])
        );
        render(<AudioTab projectId="p1" role="owner" />);

        expect(await screen.findByRole('button', { name: /no missing segments/i })).toBeDisabled();
        expect(mocks.voiceProps.canGenerateMissing).toBe(false);
    });

    it('never renders a mood radio, gender/style control or voice-message composer', async () => {
        setDetail(null);
        const { container } = render(<AudioTab projectId="p1" role="owner" />);

        expect(await screen.findByTestId('voice-panel')).toBeTruthy();
        expect(container.textContent).not.toMatch(/gender|style|energetic|voice message/i);
        expect(screen.queryByRole('radio')).toBeNull();
    });
});

describe('generation-flow narration (no VoiceoverRecord)', () => {
    const genDetail = () => {
        mocks.detail = {
            detail: {
                advertisement: {
                    id: 'ad1',
                    projectId: 'p1',
                    voiceSource: 'generated',
                    voiceover: null,
                    audioAssetId: 'au-1',
                    audioAnalysis: {
                        totalDurationSec: 12,
                        durationSource: 'probe',
                        segments: [
                            { sceneId: 'sc-1', text: 'first narration', startSec: 0, endSec: 3, confidence: 0.9, timingPrecision: 'scene' },
                            { sceneId: 'sc-2', text: 'second narration', startSec: 3, endSec: 7, confidence: 0.9, timingPrecision: 'scene' },
                            { sceneId: 'sc-3', text: 'third narration', startSec: 7, endSec: 12, confidence: 0.9, timingPrecision: 'scene' },
                        ],
                    },
                },
                script: { id: 's1', sections, updatedAt: '2026-11-28T00:00:00.000Z' },
                audio: null,
            },
        };
    };

    const layerRow = (overrides: Record<string, unknown>) => ({
        id: `row-${Math.random()}`,
        projectId: 'p1',
        assetType: 'narration',
        status: 'completed',
        isCurrent: false,
        isDeleted: false,
        createdAt: '2026-11-28T00:00:00.000Z',
        ...overrides,
    });

    it('shows scenes as ready with probe durations and prefers the playable current layer', async () => {
        genDetail();
        mocks.audio = [
            layerRow({ status: 'error', fileUrl: undefined, isCurrent: false }),
            layerRow({ fileUrl: 'https://res.cloudinary.com/demo/old.wav', createdAt: '2026-11-27T00:00:00.000Z' }),
            layerRow({ fileUrl: 'https://res.cloudinary.com/demo/current.wav', isCurrent: true }),
        ];
        render(<AudioTab projectId="p1" role="owner" />);

        expect(await screen.findByLabelText('Full narration')).toHaveAttribute(
            'src',
            'https://res.cloudinary.com/demo/current.wav'
        );
        expect(screen.getAllByText('Ready')).toHaveLength(3);
        expect(screen.queryByText('Missing')).toBeNull();
        expect(screen.getByText('3s')).toBeVisible();
        expect(screen.getByText('5s')).toBeVisible();
        expect(mocks.voiceProps.playbackUrl).toBe('https://res.cloudinary.com/demo/current.wav');
        expect(mocks.voiceProps.canGenerateMissing).toBe(false);
    });

    it('marks scenes missing when the analysis exists but no playable layer does', async () => {
        genDetail();
        mocks.audio = [layerRow({ status: 'error', fileUrl: undefined })];
        render(<AudioTab projectId="p1" role="owner" />);

        expect(await screen.findByText('Scene 1')).toBeVisible();
        expect(screen.getAllByText('Missing')).toHaveLength(3);
        expect(screen.queryByLabelText('Full narration')).toBeNull();
        expect(mocks.voiceProps.playbackUrl).toBeUndefined();
    });
});
