// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';

import enWorkspace from '../../../../../messages/en/workspace.json';
import {
    UnsavedChangesProvider,
    useUnsavedChanges,
    useUnsavedChangesBlock,
} from './unsaved-changes';

function Probe() {
    const guard = useUnsavedChanges();
    useUnsavedChangesBlock(true);
    return <button onClick={() => guard.confirmLeave()}>Try to leave</button>;
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('unsaved changes guard', () => {
    it('blocks unload and asks for confirmation before an in-app leave', () => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
        render(
            <NextIntlClientProvider locale="en" messages={{ workspace: enWorkspace }}>
                <UnsavedChangesProvider>
                    <Probe />
                </UnsavedChangesProvider>
            </NextIntlClientProvider>
        );

        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Try to leave' }));
        expect(confirm).toHaveBeenCalledWith(
            'This script has unsaved changes. Leave without saving?'
        );
    });
});
