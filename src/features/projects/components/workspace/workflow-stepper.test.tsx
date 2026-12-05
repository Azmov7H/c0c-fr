// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { render } from '../../../../../tests/helpers/workspace-intl';
import type { StageState } from '../../lib/stages';
import { WorkflowStepper } from './workflow-stepper';

const mocks = vi.hoisted(() => ({
    stages: [] as StageState[],
    currentStageId: null as string | null,
    isLoading: false,
}));

vi.mock('../../hooks/use-workflow-stages', () => ({
    useWorkflowStages: () => ({
        stages: mocks.stages,
        currentStageId: mocks.currentStageId,
        isLoading: mocks.isLoading,
    }),
}));

const stage = (overrides: Partial<StageState> = {}): StageState => ({
    id: 'script',
    label: 'Script',
    tab: 'assets',
    ready: true,
    complete: false,
    blockedReason: null,
    detail: 'No script yet',
    ...overrides,
});

/** The trigger names the current step; the menu holds the whole path. */
const openMenu = async () => {
    await userEvent.click(screen.getByRole('button', { name: /Current step/i }));
    return screen.findByTestId('stage-menu');
};

beforeEach(() => {
    mocks.stages = [
        stage({ id: 'creation', label: 'Project', complete: true, detail: 'A project' }),
        stage({ id: 'configuration', label: 'Configuration', complete: true, detail: 'youtube' }),
        stage({ id: 'script', label: 'Script', complete: false }),
        stage({ id: 'script-edit', label: 'Script edit', complete: false, blockedReason: 'Generate the script first' }),
        stage({ id: 'preview', label: 'Preview', tab: 'preview', complete: false }),
    ];
    mocks.currentStageId = 'script';
    mocks.isLoading = false;
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('workflow stepper (P11.2)', () => {
    it('names the current step and its position on the trigger', () => {
        render(<WorkflowStepper projectId="p1" />);

        const trigger = screen.getByRole('button', { name: /Current step/i });
        expect(trigger.textContent).toContain('Script');
        expect(screen.getByTestId('stage-progress').textContent).toContain('3 of 5');
    });

    it('says what to do now instead of leaving the step name alone', () => {
        render(<WorkflowStepper projectId="p1" />);

        expect(screen.getByTestId('stage-next-action').textContent).toContain('Script');
    });

    it('renders every stage in order inside the dropdown', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        const links = within(menu).getAllByRole('link');
        expect(links.map((link) => link.textContent)).toEqual([
            expect.stringContaining('Project'),
            expect.stringContaining('Configuration'),
            expect.stringContaining('Script'),
            expect.stringContaining('Script edit'),
            expect.stringContaining('Preview'),
        ]);
    });

    it('marks the current stage for assistive tech', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        const current = within(menu).getByRole('link', { name: 'Script — current step' });
        expect(current.getAttribute('aria-current')).toBe('step');
    });

    it('marks completed stages and shows what they produced', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        const project = within(menu).getByRole('link', { name: 'Project — completed' });
        expect(project.textContent).toContain('A project');
    });

    it('shows WHY a stage is blocked, not a bare lock', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        const blocked = within(menu).getByRole('link', { name: 'Script edit — blocked' });
        expect(blocked.textContent).toContain('Generate the script first');
    });

    it('deep-links each stage into the tab that performs it', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        expect(
            within(menu).getByRole('link', { name: 'Script — current step' }).getAttribute('href')
        ).toBe('/projects/p1?stage=script');
        expect(
            within(menu).getByRole('link', { name: 'Preview — not started' }).getAttribute('href')
        ).toBe('/projects/p1?tab=preview&stage=preview');
    });

    it('shows a skeleton while the stages are being derived', () => {
        mocks.isLoading = true;
        render(<WorkflowStepper projectId="p1" />);

        expect(screen.getByLabelText('Loading workflow stages')).toBeTruthy();
        expect(screen.queryByRole('button', { name: /Current step/i })).toBeNull();
    });

    it('numbers every stage and marks the current and next one', async () => {
        render(<WorkflowStepper projectId="p1" />);

        const menu = await openMenu();
        expect(within(menu).getAllByTestId('stage-number').map((n) => n.textContent)).toEqual([
            '1.', '2.', '3.', '4.', '5.',
        ]);
        expect(within(menu).getAllByTestId('stage-current')).toHaveLength(1);
        // Script edit is blocked, so the next open stage is Preview.
        const next = within(menu).getByTestId('stage-next');
        expect(next.closest('a')?.textContent).toContain('Preview');
    });
});
