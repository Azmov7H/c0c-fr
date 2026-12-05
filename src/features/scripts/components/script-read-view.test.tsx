// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { render } from '../../../../tests/helpers/workspace-intl';
import { ScriptReadView } from './script-read-view';

const sections = [
    { label: 'intro', content: 'المشهد الأول', narration: 'في قلب الصحراء، كان الليل يهمس.', durationSeconds: 12 },
    { label: 'body', content: 'المشهد الثاني', narration: 'ثم ظهرت السلعوة.', visualDirection: 'لقطة واسعة على الكثبان' },
];

const label = (value: string) => value.toUpperCase();

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('script read view', () => {
    it('opens a large-type reading view from the editor', async () => {
        render(<ScriptReadView sections={sections} version={3} sceneLabel={label} />);

        await userEvent.click(screen.getByRole('button', { name: /Read view/i }));

        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText('في قلب الصحراء، كان الليل يهمس.')).toBeTruthy();
        expect(within(dialog).getByText('ثم ظهرت السلعوة.')).toBeTruthy();
    });

    it('keeps the visual direction as a note, not as spoken text', async () => {
        render(<ScriptReadView sections={sections} version={3} sceneLabel={label} />);

        await userEvent.click(screen.getByRole('button', { name: /Read view/i }));
        const dialog = await screen.findByRole('dialog');

        expect(within(dialog).getByText('لقطة واسعة على الكثبان')).toBeTruthy();
        expect(within(dialog).getByText('INTRO')).toBeTruthy();
    });

    it('falls back to the content line when a scene has no narration', async () => {
        render(
            <ScriptReadView
                sections={[{ label: 'intro', content: 'سطر على الشاشة' }]}
                version={1}
                sceneLabel={label}
            />
        );

        await userEvent.click(screen.getByRole('button', { name: /Read view/i }));
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByText('سطر على الشاشة')).toBeTruthy();
    });
});
