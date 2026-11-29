// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import {
    WORKSPACE_TABS,
    isWorkspaceTab,
    resolveWorkspaceTab,
} from './workspace-tabs';

describe('workspace IA tab contract', () => {
    it('exposes the five production destinations plus the untouched collaboration tabs', () => {
        expect(WORKSPACE_TABS).toEqual([
            'assets',
            'content',
            'media',
            'audio',
            'preview',
            'members',
            'activity',
        ]);
    });

    it.each(['assets', 'content', 'media', 'audio', 'preview', 'members', 'activity'] as const)(
        'accepts the live tab %s',
        (tab) => {
            expect(isWorkspaceTab(tab)).toBe(true);
            expect(isWorkspaceTab(String(tab))).toBe(true);
        }
    );

    it('rejects the removed video tab and unknown values', () => {
        expect(isWorkspaceTab('video')).toBe(false);
        expect(isWorkspaceTab('unknown')).toBe(false);
        expect(isWorkspaceTab(null)).toBe(false);
    });

    it('resolves a legacy video deep link to Preview and unknown values to Assets', () => {
        expect(resolveWorkspaceTab('video')).toBe('preview');
        expect(resolveWorkspaceTab('unknown')).toBe('assets');
        expect(resolveWorkspaceTab(null)).toBe('assets');
        expect(resolveWorkspaceTab('audio')).toBe('audio');
    });
});
