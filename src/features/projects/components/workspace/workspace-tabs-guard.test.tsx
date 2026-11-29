// @vitest-environment jsdom
/**
 * WP3 — a dirty Content editor must not be switched away from silently.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

import { render } from '../../../../../tests/helpers/workspace-intl';
import { WorkspaceTabs, type WorkspaceTab } from './workspace-tabs';

const mocks = vi.hoisted(() => ({
    isDirty: false,
    confirmLeave: vi.fn(),
    onTabChange: vi.fn(),
}));

vi.mock('./unsaved-changes', () => ({
    UnsavedChangesProvider: ({ children }: { children: React.ReactNode }) => children,
    useUnsavedChanges: () => ({
        isDirty: mocks.isDirty,
        setDirty: vi.fn(),
        confirmLeave: mocks.confirmLeave,
    }),
    useUnsavedChangesBlock: () => undefined,
}));

vi.mock('./assets-tab', () => ({ AssetsTab: () => <div>assets</div> }));
vi.mock('./preview-panel', () => ({ PreviewPanel: () => <div>preview</div> }));
vi.mock('./project-export', () => ({ ProjectExport: () => <div>export</div> }));
vi.mock('./content-tab', () => ({ ContentTab: () => <div>content</div> }));
vi.mock('./media-tab', () => ({ MediaTab: () => <div>media</div> }));
vi.mock('./audio-tab', () => ({ AudioTab: () => <div>audio</div> }));
vi.mock('./members-tab', () => ({ MembersTab: () => <div>members</div> }));
vi.mock('./activity-tab', () => ({ ActivityTab: () => <div>activity</div> }));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    mocks.isDirty = false;
});

describe('WP3 workspace tab guard', () => {
    it('asks before leaving a dirty Content tab and obeys the answer', () => {
        mocks.isDirty = true;
        render(
            <WorkspaceTabs
                projectId="p1"
                role="owner"
                tab="content"
                onTabChange={mocks.onTabChange}
            />
        );

        mocks.confirmLeave.mockReturnValue(false);
        const audio = screen.getByRole('tab', { name: 'Audio' });
        fireEvent.mouseDown(audio, { button: 0 });
        expect(mocks.confirmLeave).toHaveBeenCalled();
        expect(mocks.onTabChange).not.toHaveBeenCalled();

        mocks.confirmLeave.mockReturnValue(true);
        fireEvent.mouseDown(audio, { button: 0 });
        expect(mocks.onTabChange).toHaveBeenCalledWith('audio' as WorkspaceTab);
    });
});
