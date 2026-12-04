'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

/**
 * Load-failure page for the admin shell.
 *
 * A timeout, a dropped connection or a 5xx from `GET /api/v1/admin/me` is not a
 * permission answer: the backend never said no. Rendering the neutral 403 page
 * for it told an admin they had lost access while the API was merely slow (a
 * cold Mongo Atlas connection), so the two outcomes are split here and this one
 * offers a retry instead of a dead end.
 */
export function AdminLoadErrorPage() {
    const t = useTranslations('admin');
    const router = useRouter();
    return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 text-center">
            <h1 className="font-display text-3xl font-bold">{t('pages.loadError.title')}</h1>
            <p className="max-w-md text-base text-muted-foreground">
                {t('pages.loadError.message')}
            </p>
            <Button variant="outline" onClick={() => router.refresh()}>
                {t('pages.loadError.retry')}
            </Button>
        </div>
    );
}
