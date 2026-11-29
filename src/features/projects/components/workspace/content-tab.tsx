'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useGenerateScript, useProjectScripts } from '@/features/scripts/hooks/use-scripts';
import { toApiError } from '@/lib/api-error';

import type { ProjectRole } from '../../types';

function TabSkeleton() {
    const t = useTranslations('workspace');
    return (
        <div className="space-y-3" role="status" aria-label={t('tabs.loading')}>
            <Skeleton className="h-10 w-64 rounded-lg" />
            <Skeleton className="h-32 w-full rounded-xl" />
        </div>
    );
}

const ScriptEditor = dynamic(
    () => import('@/features/scripts/components/script-editor').then((mod) => mod.ScriptEditor),
    { ssr: false, loading: () => <TabSkeleton /> }
);

/**
 * WP3 — the Content destination owns scene editing. Every non-deleted script
 * version is reachable from the selector; the server's newest row is only the
 * default, never the only editable record.
 */
export function ContentTab({ projectId, role }: { projectId: string; role: ProjectRole }) {
    const t = useTranslations('workspace');
    const scripts = useProjectScripts(projectId);
    const generateScript = useGenerateScript();
    const canEdit = role === 'owner' || role === 'editor';
    const [selectedId, setSelectedId] = useState<string | null>(null);

    if (scripts.isLoading) {
        return (
            <div className="space-y-3" role="status" aria-label={t('tabs.loading')}>
                <Skeleton className="h-10 w-64 rounded-lg" />
                <Skeleton className="h-48 w-full rounded-xl" />
            </div>
        );
    }

    if (scripts.isError) {
        return (
            <Alert variant="destructive">
                <AlertTitle>{t('shell.loadErrorTitle')}</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center gap-3">
                    {toApiError(scripts.error, t('shell.loadErrorFallback')).message}
                    <Button variant="outline" className="h-11" onClick={() => scripts.refetch()}>
                        {t('shell.retry')}
                    </Button>
                </AlertDescription>
            </Alert>
        );
    }

    const versions = [...(scripts.data ?? [])]
        .filter((script) => !script.isDeleted)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const selected = versions.find((script) => script.id === selectedId) ?? versions[0];

    return (
        <section id="scripts" className="space-y-6" aria-labelledby="content-heading">
            <div className="space-y-1">
                <h2 id="content-heading" className="text-xl font-semibold">
                    {t('tabs.content')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('assets.scripts.description')}
                </p>
            </div>
            {versions.length > 1 ? (
                <nav aria-label={t('content.versionsTitle')} className="flex flex-wrap gap-2">
                    {versions.map((script) => (
                        <Button
                            key={script.id}
                            type="button"
                            size="sm"
                            variant={script.id === selected?.id ? 'secondary' : 'outline'}
                            aria-current={script.id === selected?.id ? 'true' : undefined}
                            onClick={() => setSelectedId(script.id)}
                        >
                            {t('content.versionAction', { version: script.version })}
                        </Button>
                    ))}
                </nav>
            ) : null}
            {selected ? (
                <ScriptEditor key={selected.id} scriptId={selected.id} />
            ) : (
                <EmptyState
                    title={t('tabs.content')}
                    description={t('assets.scripts.empty', {
                        hint: canEdit ? t('assets.scripts.emptyEditor') : t('assets.scripts.emptyViewer'),
                    })}
                    icon={FileText}
                    action={
                        canEdit
                            ? {
                                  label: t('assets.generate'),
                                  onClick: () => generateScript.mutate(projectId),
                                  disabled: generateScript.isPending,
                                  icon: generateScript.isPending ? (
                                      <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                                  ) : undefined,
                              }
                            : undefined
                    }
                />
            )}
        </section>
    );
}
