'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, ChevronDown, CircleDashed, Lock } from 'lucide-react';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import { useWorkflowStages } from '../../hooks/use-workflow-stages';
import { stageHref, stageWaitsOnUser, type StageState } from '../../lib/stages';
import { workflowStateLabel, type WorkflowState } from '../../lib/workspace-labels';

function StageIcon({ stage, isCurrent, className }: { stage: StageState; isCurrent: boolean; className?: string }) {
    if (stage.complete) {
        return (
            <span
                className={cn('flex size-6 shrink-0 items-center justify-center rounded-full bg-success/15 text-success', className)}
                aria-hidden="true"
            >
                <Check className="size-3.5" />
            </span>
        );
    }
    if (stage.blockedReason) {
        return (
            <span
                className={cn('flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground', className)}
                aria-hidden="true"
            >
                <Lock className="size-3.5" />
            </span>
        );
    }
    return (
        <span
            className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border',
                isCurrent ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground',
                className
            )}
            aria-hidden="true"
        >
            <CircleDashed className="size-3.5" />
        </span>
    );
}

/**
 * P11.2 — the guided production path.
 *
 * A stepper, not a wizard: the stages link INTO the existing workspace
 * surfaces (the tabs stay exactly as they are), and every stage's state is
 * derived from the assets that exist — never from a stored flag.
 *
 * - a completed stage is check-marked;
 * - the current stage (the first incomplete one) is highlighted and marked
 *   `aria-current="step"`;
 * - a blocked stage shows WHY it is blocked, not a bare lock.
 *
 * Redesign pass (Dec 5, user feedback): the strip of pills ate a full row
 * above the tabs and still said nothing about what to do next. It is now a
 * single dropdown: the trigger names the current step and the action it
 * needs, and the menu holds the whole path. Every stage keeps its state text
 * for assistive tech, and the current stage's detail stays visible as a
 * caption under the trigger.
 */
export function WorkflowStepper({ projectId }: { projectId: string }) {
    const t = useTranslations('workspace');
    const tc = useTranslations('projects');
    const { stages, currentStageId, isLoading } = useWorkflowStages(projectId);
    const [open, setOpen] = useState(false);
    const shellRef = useRef<HTMLDivElement>(null);

    // A disclosure, not a menu library: the project page's first-load budget
    // leaves no room for another portal/popper runtime for seven links.
    useEffect(() => {
        if (!open) return;
        const onPointerDown = (event: MouseEvent | TouchEvent) => {
            if (!shellRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('touchstart', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('touchstart', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    if (isLoading) {
        return (
            <Skeleton
                className="h-14 w-full rounded-xl"
                aria-label={t('workflow.loading')}
            />
        );
    }

    const currentIndex = stages.findIndex((s) => s.id === currentStageId);
    const current = stages.find((s) => s.id === currentStageId);
    const nextId = stages.find(
        (s, i) => i > currentIndex && currentIndex >= 0 && !s.complete && !s.blockedReason
    )?.id;
    const nextStage = stages.find((s) => s.id === nextId);
    const firstBlocked = stages.find((s) => s.blockedReason && !s.complete);
    const allComplete = stages.length > 0 && stages.every((s) => s.complete);

    // The one line the trigger owes the reader: what is being done now, and
    // what comes after it. A blocked next step states its reason instead of a
    // bare label.
    const actionStage = current && !current.complete ? current : nextStage ?? current;
    const actionText = allComplete
        ? t('workflow.allDone')
        : actionStage
          ? actionStage.blockedReason && !actionStage.complete
              ? actionStage.blockedReason
              : stageWaitsOnUser(actionStage.id) && !actionStage.complete
                ? t('workflow.waitingOnYou', { stage: actionStage.label })
                : t('workflow.nextAction', { stage: actionStage.label })
          : null;

    const stateOf = (stage: StageState, isCurrent: boolean): WorkflowState =>
        stage.complete
            ? 'completed'
            : stage.blockedReason
              ? 'blocked'
              : isCurrent
                ? 'current'
                : 'notStarted';

    return (
        <nav aria-label={t('workflow.aria')} className="min-w-0 max-w-full">
            <div ref={shellRef} className="relative">
                    <button
                        type="button"
                        aria-expanded={open}
                        aria-controls="workspace-stage-menu"
                        onClick={() => setOpen((value) => !value)}
                        className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/60 px-3 py-2 text-start transition-colors',
                            'hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                        )}
                    >
                        <span className="flex min-w-0 items-center gap-2">
                            {current ? (
                                <StageIcon stage={current} isCurrent />
                            ) : (
                                <CircleDashed className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
                            )}
                            <span className="min-w-0">
                                <span className="block text-[11px] font-medium text-muted-foreground">
                                    {t('workflow.currentStep')}
                                    {currentIndex >= 0 ? (
                                        <span className="tabular-nums" data-testid="stage-progress">
                                            {' · '}
                                            {t('workflow.stepProgress', {
                                                index: currentIndex + 1,
                                                total: stages.length,
                                            })}
                                        </span>
                                    ) : null}
                                </span>
                                <span className="block truncate text-sm font-semibold">
                                    {current?.label ?? t('workflow.noStage')}
                                </span>
                            </span>
                        </span>
                        <span className="flex min-w-0 items-center gap-2">
                            {actionText ? (
                                <span className="hidden max-w-[42ch] truncate text-xs text-muted-foreground sm:block" data-testid="stage-next-action">
                                    {actionText}
                                </span>
                            ) : null}
                            <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </span>
                    </button>
                {open ? (
                <div
                    id="workspace-stage-menu"
                    className="absolute inset-x-0 top-full z-50 mt-2 rounded-xl border border-border/60 bg-popover p-2 shadow-lg"
                    data-testid="stage-menu"
                >
                    <p className="px-1 pb-2 text-xs font-semibold text-muted-foreground">
                        {t('workflow.openSteps')}
                    </p>
                    <ul className="max-h-[60vh] space-y-0.5 overflow-y-auto">
                    {stages.map((stage, index) => {
                        const isCurrent = stage.id === currentStageId;
                        const state = stateOf(stage, isCurrent);
                        return (
                            <li key={stage.id}>
                                <Link
                                    href={stageHref(projectId, stage)}
                                    aria-current={isCurrent ? 'step' : undefined}
                                    aria-label={t('workflow.stageAria', {
                                        label: stage.label,
                                        state: workflowStateLabel(t, state),
                                    })}
                                    onClick={() => setOpen(false)}
                                    className={cn(
                                        'flex items-start gap-2 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50',
                                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        isCurrent && 'bg-primary/5'
                                    )}
                                >
                                    <StageIcon stage={stage} isCurrent={isCurrent} />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-1.5">
                                            <span
                                                className="text-[10px] font-semibold tabular-nums text-muted-foreground"
                                                data-testid="stage-number"
                                            >
                                                {index + 1}.
                                            </span>
                                            <span className="truncate font-medium">{stage.label}</span>
                                            {isCurrent ? (
                                                <span
                                                    className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground"
                                                    data-testid="stage-current"
                                                >
                                                    {tc('stageBadge.current')}
                                                </span>
                                            ) : stage.id === nextId ? (
                                                <span
                                                    className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
                                                    data-testid="stage-next"
                                                >
                                                    {tc('stageBadge.next')}
                                                </span>
                                            ) : null}
                                        </span>
                                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                            {stage.blockedReason && !stage.complete
                                                ? stage.blockedReason
                                                : stage.complete
                                                  ? stage.detail
                                                  : stage.detail || workflowStateLabel(t, state)}
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                    </ul>
                </div>
                ) : null}
            </div>
            {current?.detail || (firstBlocked && firstBlocked.id !== currentStageId) ? (
                <p className="flex flex-wrap gap-x-3 px-1 pt-1 text-xs text-muted-foreground">
                    {current?.detail && !current.complete ? <span>{current.detail}</span> : null}
                    {firstBlocked && firstBlocked.id !== currentStageId ? (
                        <span>{firstBlocked.blockedReason}</span>
                    ) : null}
                </p>
            ) : null}
        </nav>
    );
}
