'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen, Clock, Eye } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

export interface ReadableSection {
    label: string;
    content: string;
    narration?: string;
    visualDirection?: string;
    durationSeconds?: number;
}

/**
 * A read view of the script, not another editor.
 *
 * The editor is a form: small fields, labels, selects. Reading a 10-scene
 * script through it is work. This renders the same sections as a page of
 * large, generously spaced text so the writer can read the whole scenario the
 * way it will be heard, straight from the current (possibly unsaved) form
 * values.
 */
export function ScriptReadView({
    sections,
    version,
    sceneLabel,
    title,
}: {
    sections: ReadableSection[];
    version: number;
    sceneLabel: (label: string) => string;
    title?: string;
}) {
    const t = useTranslations('scripts');
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="h-11 rounded-xl">
                    <BookOpen className="me-2 h-4 w-4" aria-hidden="true" />
                    {t('readView.trigger')}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[92vh] gap-0 overflow-hidden p-0 sm:max-w-3xl">
                <DialogHeader className="border-b border-border/60 px-6 py-4">
                    <DialogTitle className="text-lg">
                        {title ?? t('readView.title', { version })}
                    </DialogTitle>
                    <DialogDescription>{t('readView.description')}</DialogDescription>
                </DialogHeader>
                <div className="max-h-[70vh] overflow-y-auto px-6 py-6">
                    {sections.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t('readView.empty')}</p>
                    ) : (
                        <ol className="space-y-10">
                            {sections.map((section, index) => {
                                const spoken = (section.narration || section.content || '').trim();
                                return (
                                    <li key={index} className="space-y-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary tabular-nums">
                                                {index + 1}
                                            </span>
                                            <span className="text-sm font-semibold text-muted-foreground">
                                                {sceneLabel(section.label)}
                                            </span>
                                            {section.durationSeconds ? (
                                                <Badge variant="outline" className="gap-1 font-normal">
                                                    <Clock className="size-3" aria-hidden="true" />
                                                    {t('readView.duration', { seconds: section.durationSeconds })}
                                                </Badge>
                                            ) : null}
                                        </div>
                                        <p
                                            dir="auto"
                                            className="text-lg leading-loose whitespace-pre-line text-foreground md:text-xl md:leading-loose"
                                        >
                                            {spoken || t('readView.emptyScene')}
                                        </p>
                                        {section.visualDirection ? (
                                            <p
                                                dir="auto"
                                                className="flex items-start gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm leading-relaxed text-muted-foreground"
                                            >
                                                <Eye className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                                <span>{section.visualDirection}</span>
                                            </p>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
