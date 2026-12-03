'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { RENDER_STATUSES } from '@/features/admin/services/renders.admin.service';

/** Renders filters: user search, status and failure code. Apply re-issues `router.push`. */
export function RendersFilterBar() {
    const t = useTranslations('admin');
    const router = useRouter();
    const searchParams = useSearchParams();
    const [q, setQ] = useState(searchParams.get('q') ?? '');
    const [status, setStatus] = useState(searchParams.get('status') ?? '');
    const [errorCode, setErrorCode] = useState(searchParams.get('errorCode') ?? '');

    const apply = () => {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (status) params.set('status', status);
        if (errorCode.trim()) params.set('errorCode', errorCode.trim());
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
                <Label htmlFor="renders-q" className="sr-only">
                    {t('pages.renders.filters.search')}
                </Label>
                <Input
                    id="renders-q"
                    value={q}
                    placeholder={t('pages.renders.filters.search')}
                    className="w-60"
                    onChange={(event) => setQ(event.target.value)}
                />
            </div>
            <div className="space-y-1">
                <Label htmlFor="renders-status" className="sr-only">
                    {t('pages.renders.filters.status')}
                </Label>
                <select
                    id="renders-status"
                    value={status}
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                    onChange={(event) => setStatus(event.target.value)}
                >
                    <option value="">{t('pages.renders.filters.allStatuses')}</option>
                    {RENDER_STATUSES.map((value) => (
                        <option key={value} value={value}>
                            {value}
                        </option>
                    ))}
                </select>
            </div>
            <div className="space-y-1">
                <Label htmlFor="renders-error" className="sr-only">
                    {t('pages.renders.filters.errorCode')}
                </Label>
                <Input
                    id="renders-error"
                    value={errorCode}
                    placeholder={t('pages.renders.filters.errorCode')}
                    className="w-48"
                    onChange={(event) => setErrorCode(event.target.value)}
                />
            </div>
            <Button type="submit" size="sm">
                {t('pages.renders.filters.apply')}
            </Button>
        </form>
    );
}
