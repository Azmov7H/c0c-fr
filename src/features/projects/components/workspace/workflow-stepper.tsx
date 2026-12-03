'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Check, CircleDashed, Lock } from 'lucide-react';

import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

import { useWorkflowStages } from '../../hooks/use-workflow-stages';
import { stageHref, type StageState } from '../../lib/stages';
import { workflowStateLabel, type WorkflowState } from '../../lib/workspace-labels';

function StageIcon({ stage, isCurrent }: { stage: StageState; isCurrent: boolean }) {
    if (stage.complete) {
        return (
            <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"
                aria-hidden="true"
            >
                <Check className="size-3.5" />
            </span>
        );
    }
    if (stage.blockedReason) {
        return (
            <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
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
                isCurrent ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'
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
 * Redesign pass (project page readability): the strip is one slim row of
 * pills instead of a grid of tall cards, so the actual tab content reaches
 * the fold. The current stage's detail and the first blocked stage's reason
 * move to a single caption line under the strip; every stage keeps its full
 * state text for assistive tech inside the link (sr-only).
 */
export function WorkflowStepper({ projectId }: { projectId: string }) {
    const t = useTranslations('workspace');
    const tc = useTranslations('projects');
    const { stages, currentStageId, isLoading } = useWorkflowStages(projectId);

    if (isLoading) {
        return (
            <Skeleton
                className="h-9 w-full rounded-full"
                aria-label={t('workflow.loading')}
            />
        );
    }

    const currentIndex = stages.findIndex((s) => s.id === currentStageId);
    const nextId = stages.find(
        (s, i) => i > currentIndex && currentIndex >= 0 && !s.complete && !s.blockedReason
    )?.id;
    const current = stages.find((s) => s.id === currentStageId);
    const firstBlocked = stages.find((s) => s.blockedReason && !s.complete);

    return (
        <nav aria-label={t('workflow.aria')} className="min-w-0 max-w-full">
            <ol className="flex w-full max-w-full items-center gap-1 overflow-x-auto py-1">
                {stages.map((stage, index) => {
                    const isCurrent = stage.id === currentStageId;
                    const isNext = stage.id === nextId;
                    const state: WorkflowState = stage.complete
                        ? 'completed'
                        : stage.blockedReason
                          ? 'blocked'
                          : isCurrent
                            ? 'current'
                            : 'notStarted';
                    return (
                        <li key={stage.id} className="shrink-0">
                            <Link
                                href={stageHref(projectId, stage)}
                                aria-current={isCurrent ? 'step' : undefined}
                                aria-label={t('workflow.stageAria', {
                                    label: stage.label,
                                    state: workflowStateLabel(t, state),
                                })}
                                className={cn(
                                    'flex min-h-9 shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-xs transition-colors',
                                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                    isCurrent
                                        ? 'border-primary/60 bg-primary/5'
                                        : 'border-border/60 hover:bg-muted/40'
                                )}
                            >
                                <StageIcon stage={stage} isCurrent={isCurrent} />
                                <span
                                    className="text-[10px] font-semibold tabular-nums text-muted-foreground"
                                    data-testid="stage-number"
                                >
                                    {index + 1}.
                                </span>
                                <span className="whitespace-nowrap font-medium">{stage.label}</span>
                                {isCurrent || isNext ? (
                                    <span
                                        className={cn(
                                            'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                                            isCurrent
                                                ? 'bg-primary text-primary-foreground'
                                                : 'bg-muted text-muted-foreground'
                                        )}
                                        data-testid={isCurrent ? 'stage-current' : 'stage-next'}
                                    >
                                        {isCurrent ? tc('stageBadge.current') : tc('stageBadge.next')}
                                    </span>
                                ) : null}
                                <span className="sr-only">
                                    {stage.blockedReason && !stage.complete
                                        ? stage.blockedReason
                                        : stage.complete
                                          ? stage.detail
                                          : ''}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ol>
            {current?.detail || (firstBlocked && firstBlocked.id !== currentStageId) ? (
                <p className="flex flex-wrap gap-x-3 px-1 pb-1 text-xs text-muted-foreground">
                    {current?.detail && !current.complete ? (
                        <span>{current.detail}</span>
                    ) : null}
                    {firstBlocked && firstBlocked.id !== currentStageId ? (
                        <span>{firstBlocked.blockedReason}</span>
                    ) : null}
                </p>
            ) : null}
        </nav>
    );
}
