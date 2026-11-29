// @vitest-environment jsdom
/**
 * WP3 — the Content destination exposes every stored script version, not just
 * the newest row, and owns no audio/media surfaces.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

import type { Script } from '@/features/scripts/types';
import { render, renderArabic } from '../../../../../tests/helpers/workspace-intl';
import { ContentTab } from './content-tab';

const mocks = vi.hoisted(() => ({
    scripts: [] as Script[],
    scriptsQuery: {} as { isLoading: boolean; isError: boolean; data?: Script[]; error?: unknown; refetch: () => void },
}));

vi.mock('@/features/scripts/hooks/use-scripts', () => ({
    useProjectScripts: () => mocks.scriptsQuery,
    useGenerateScript: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/scripts/components/script-editor', () => ({
    ScriptEditor: ({ scriptId }: { scriptId: string }) => <div data-testid="editor">{scriptId}</div>,
}));

const script = (id: string, version: number, createdAt: string): Script =>
    ({
        id,
        projectId: 'p1',
        userId: 'u1',
        version,
        status: 'completed',
        sections: [],
        wordCount: 1,
        estimatedTime: '0:00',
        readingLevel: 'B2',
        sentiment: 'neutral',
        isDeleted: false,
        createdAt,
        updatedAt: createdAt,
    }) as Script;

beforeEach(() => {
    mocks.scripts = [
        script('s-old', 1, '2026-11-01T00:00:00.000Z'),
        script('s-new', 3, '2026-11-29T00:00:00.000Z'),
    ];
    mocks.scriptsQuery = {
        isLoading: false,
        isError: false,
        data: mocks.scripts,
        refetch: vi.fn(),
    };
});

afterEach(() => {
    cleanup();
});

describe('WP3 content destination', () => {
    it('opens every stored script version from a visible selector', async () => {
        const { container } = render(<ContentTab projectId="p1" role="owner" />);

        expect((await screen.findByTestId('editor')).textContent).toBe('s-new');
        fireEvent.click(screen.getByRole('button', { name: 'Version 1' }));
        expect((await screen.findByTestId('editor')).textContent).toBe('s-old');
        fireEvent.click(screen.getByRole('button', { name: 'Version 3' }));
        expect((await screen.findByTestId('editor')).textContent).toBe('s-new');

        expect(container.querySelector('audio')).toBeNull();
        expect(screen.queryByRole('button', { name: /narration|music|sound effects|upload|download/i })).toBeNull();
    });

    it('labels the version selector in Arabic', () => {
        renderArabic(<ContentTab projectId="p1" role="owner" />);

        expect(screen.getByRole('button', { name: 'الإصدار 1' })).toBeVisible();
        expect(screen.getByRole('button', { name: 'الإصدار 3' })).toBeVisible();
    });
});
