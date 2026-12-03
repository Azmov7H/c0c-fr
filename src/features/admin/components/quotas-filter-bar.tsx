'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

/**
 * Quotas filters: user search, feature, month and "exhausted only". The page is server-rendered;
 * Apply re-issues `router.push` with the query so the server refetches.
 */
export function QuotasFilterBar() {
    const t = useTranslations('admin');
    const router = useRouter();
    const searchParams = useSearchParams();
    const [q, setQ] = useState(searchParams.get('q') ?? '');
    const [feature, setFeature] = useState(searchParams.get('feature') ?? '');
    const [month, setMonth] = useState(searchParams.get('month') ?? '');
    const [exhausted, setExhausted] = useState(searchParams.get('exhausted') === 'true');

    const apply = () => {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (feature.trim()) params.set('feature', feature.trim());
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month.trim())) params.set('month', month.trim());
        if (exhausted) params.set('exhausted', 'true');
        void router.push(`?${params.toString()}`);
    };

    return (
        <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
                event.preventDefault();
                apply();
            }}
        >
            <div className="space-y-1">
                <Label htmlFor="quotas-q" className="sr-only">
                    {t('pages.quotas.filters.search')}
                </Label>
                <Input
                    id="quotas-q"
                    value={q}
                    placeholder={t('pages.quotas.filters.search')}
                    className="w-60"
                    onChange={(event) => setQ(event.target.value)}
                />
            </div>
            <div className="space-y-1">
                <Label htmlFor="quotas-feature" className="sr-only">
                    {t('pages.quotas.filters.feature')}
                </Label>
                <Input
                    id="quotas-feature"
                    value={feature}
                    placeholder={t('pages.quotas.filters.feature')}
                    className="w-44"
                    onChange={(event) => setFeature(event.target.value)}
                />
            </div>
            <div className="space-y-1">
                <Label htmlFor="quotas-month" className="sr-only">
                    {t('pages.quotas.filters.month')}
                </Label>
                <Input
                    id="quotas-month"
                    value={month}
                    placeholder={t('pages.quotas.filters.month')}
                    className="w-40"
                    onChange={(event) => setMonth(event.target.value)}
                />
            </div>
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={exhausted} onChange={(event) => setExhausted(event.target.checked)} />
                {t('pages.quotas.filters.exhausted')}
            </label>
            <Button type="submit" size="sm">
                {t('pages.quotas.filters.apply')}
            </Button>
        </form>
    );
}
