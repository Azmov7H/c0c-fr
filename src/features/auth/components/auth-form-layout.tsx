'use client';

import * as React from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/**
 * One layout for every auth card (T12 acceptance: login and signup share a
 * single layout component, not two divergent copies).
 *
 * AR-026: the card's own line (the copyright) is copy, so it comes from the
 * catalog; everything else arrives as props from the form that owns it.
 */
interface AuthFormLayoutProps {
    /** Card title + description. */
    title: string;
    description: string;
    children: React.ReactNode;
    /** Optional bar under the card (link to the opposite flow). */
    footer?: React.ReactNode;
    /**
     * The provider buttons, rendered by the page because they are a server
     * component. They sit inside the card, above one divider, so the page has a
     * single headline instead of the buttons floating over a second one.
     */
    oauth?: React.ReactNode;
    className?: string;
}

export function AuthFormLayout({
    title,
    description,
    children,
    footer,
    oauth,
    className,
}: AuthFormLayoutProps) {
    // AR-026: the catalog owns the card's own line.
    const t = useTranslations('auth');

    return (
        <div className="relative min-h-screen bg-background overflow-hidden">
            <div
                className={cn(
                    'relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-6xl flex-col items-center justify-start px-4 py-6',
                    'lg:grid lg:grid-cols-[1.1fr_minmax(0,460px)] lg:items-center lg:justify-center lg:gap-16 lg:py-12',
                    className
                )}
            >
                {/* The promise lives beside the form on a wide screen. */}
                <div className="hidden lg:block">
                    <div className="inline-flex items-center justify-center p-3 bg-primary ring-8 ring-primary/10 rounded-2xl shadow-glow">
                        <Sparkles className="h-8 w-8 text-primary-foreground" aria-hidden="true" />
                    </div>
                    <p className="mt-8 max-w-md text-4xl font-extrabold leading-tight tracking-tight text-foreground">
                        {t('layout.brandTitle')}
                    </p>
                    <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
                        {t('layout.brandBody')}
                    </p>
                    <p className="mt-6 text-sm font-medium text-foreground/80">
                        {t('layout.brandNote')}
                    </p>
                </div>

                <div className="w-full max-w-[460px] animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none">
                <Card className="glass border-border/50 shadow-premium overflow-hidden">
                    <CardHeader className="space-y-1 pb-4">
                        {/* The visible card title is the page's h1: a sighted reader and a
                        screen reader now name the page the same way. The brand column
                        headline below is marketing copy, so it is not a heading. */}
                    <CardTitle className="text-xl font-bold">
                        <h1 className="text-xl font-bold">{title}</h1>
                    </CardTitle>
                        <CardDescription>{description}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* The provider block draws its own divider; a second one read as
                            two rules with an empty band between them. */}
                        {oauth}
                        {children}
                    </CardContent>
                    {footer ? (
                        <div className="bg-muted/30 p-6 text-center border-t border-border/50">{footer}</div>
                    ) : null}
                </Card>

                    <p className="text-center text-[10px] text-muted-foreground mt-8 uppercase tracking-[0.2em] font-bold">
                        {t('layout.copyright', { year: new Date().getFullYear() })}
                    </p>
                </div>
            </div>
        </div>
    );
}
