'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { BrandFields } from './brand-fields';
import { ChannelLink } from './channel-link';
import { useSetVideoStyle, useVideoStyle } from '../hooks/use-settings';

/** Palette swatches for the presets the server ships. Unknown ids still render, with a neutral swatch. */
const SWATCHES: Record<string, [string, string]> = {
    'clean-light': ['#F8FAFC', '#2563EB'],
    'neon-pop': ['#1A0B2E', '#F43F9D'],
    'night-green': ['#0A0F14', '#00E07A'],
    'zero-dev': ['#0A0F14', '#00E07A'],
};

/**
 * Per-user choice of the animated-video style. The server owns the list of valid presets; "Default look" clears the
 * choice, which keeps each video type's own layout.
 */
export function VideoStyleCard() {
    const t = useTranslations('settings');
    const { data, isLoading, isError } = useVideoStyle();
    const save = useSetVideoStyle();

    const label = (id: string): string => (t.has(`videoStyle.presets.${id}` as never) ? t(`videoStyle.presets.${id}` as never) : id);

    return (
        <Card>
            <CardHeader>
                <CardTitle>{t('videoStyle.title')}</CardTitle>
                <CardDescription>{t('videoStyle.description')}</CardDescription>
            </CardHeader>
            <CardContent>
                <BrandFields />
                <ChannelLink />
                {isLoading ? (
                    <Skeleton className="h-16 w-full" />
                ) : isError || !data ? (
                    <p className="text-sm text-destructive">{t('videoStyle.loadFailed')}</p>
                ) : (
                    <div role="radiogroup" aria-label={t('videoStyle.title')} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[null, ...data.presets].map((id) => {
                            const selected = (data.stylePreset ?? null) === id;
                            const [bg, accent] = id ? (SWATCHES[id] ?? ['#E5E7EB', '#6B7280']) : ['#E5E7EB', '#9CA3AF'];
                            return (
                                <Button
                                    key={id ?? 'none'}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    variant="outline"
                                    disabled={save.isPending}
                                    onClick={() => !selected && save.mutate(id)}
                                    className={cn(
                                        'h-auto justify-start gap-3 px-4 py-3 text-start',
                                        selected && 'border-primary bg-primary/10'
                                    )}
                                >
                                    <span
                                        aria-hidden
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border"
                                        style={{ background: bg }}
                                    >
                                        <span className="h-3 w-3 rounded-full" style={{ background: accent }} />
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col">
                                        <span className="font-medium">{id ? label(id) : t('videoStyle.none')}</span>
                                        {id === null && <span className="text-xs text-muted-foreground">{t('videoStyle.noneHint')}</span>}
                                    </span>
                                    {selected && <Check className="h-4 w-4 text-primary" aria-hidden />}
                                </Button>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
