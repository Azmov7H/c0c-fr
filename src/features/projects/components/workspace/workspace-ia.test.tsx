// @vitest-environment jsdom
/**
 * WP1 — the shell exposes the redesigned destinations and nothing else.
 * This is a contract test: it must fail if a removed tab returns or if a
 * destination is renamed away from the catalog-backed label.
 */
import * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

import { render, renderArabic } from '../../../../../tests/helpers/workspace-intl';

const panels = vi.hoisted(() => ({
    content: vi.fn(),
    audio: vi.fn(),
}));

vi.mock('./content-tab', () => ({
    ContentTab: () => {
        panels.content();
        return <div>content panel</div>;
    },
}));

vi.mock('./audio-tab', () => ({
    AudioTab: () => {
        panels.audio();
        return <div>audio panel</div>;
    },
}));

vi.mock('./members-tab', () => ({ MembersTab: () => <div>members panel</div> }));
vi.mock('./activity-tab', () => ({ ActivityTab: () => <div>activity panel</div> }));
vi.mock('./project-export', () => ({
    ProjectExport: () => <div data-testid="project-export">export panel</div>,
}));

import { WorkspaceTabs } from './workspace-tabs';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('WP1 workspace shell', () => {
    it('shows the redesigned English destinations and no Video trigger', () => {
        render(<WorkspaceTabs projectId="p1" role="owner" tab="assets" onTabChange={vi.fn()} />);

        expect(screen.getByRole('tab', { name: 'Overview' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'Content' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'Media Library' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'Audio' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'Preview' })).toBeVisible();
        expect(screen.queryByRole('tab', { name: 'Video' })).toBeNull();
    });

    it('shows the Arabic destinations from the catalog', () => {
        renderArabic(
            <WorkspaceTabs projectId="p1" role="owner" tab="content" onTabChange={vi.fn()} />
        );

        expect(screen.getByRole('tab', { name: 'نظرة عامة' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'المحتوى' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'مكتبة الوسائط' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'الصوتيات' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'معاينة' })).toBeVisible();
        expect(screen.queryByRole('tab', { name: 'الفيديو' })).toBeNull();
    });

    it('keeps the authenticated export under Preview', async () => {
        render(<WorkspaceTabs projectId="p1" role="owner" tab="preview" onTabChange={vi.fn()} />);

        expect(await screen.findByTestId('project-export')).toBeVisible();
        expect(document.querySelector('#export')).not.toBeNull();
    });

    it('reports Content and Audio tab changes through the shell', () => {
        const onTabChange = vi.fn();
        render(<WorkspaceTabs projectId="p1" role="owner" tab="assets" onTabChange={onTabChange} />);

        const content = screen.getByRole('tab', { name: 'Content' });
        const audio = screen.getByRole('tab', { name: 'Audio' });
        fireEvent.mouseDown(content, { button: 0 });
        fireEvent.mouseDown(audio, { button: 0 });

        const changed = onTabChange.mock.calls.map(([tab]) => tab);
        expect(changed).toContain('content');
        expect(changed).toContain('audio');
        expect(changed).not.toContain('video');
    });
});
