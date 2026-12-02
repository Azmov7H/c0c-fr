'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useBrand, useSetBrand } from '../hooks/use-settings';

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Brand name and colour. The server derives each video's look from these plus the video's purpose. */
export function BrandFields() {
    const t = useTranslations('settings');
    const { data } = useBrand();
    const save = useSetBrand();
    // null = untouched, so the saved value shows through without copying server state into local state.
    const [nameEdit, setName] = React.useState<string | null>(null);
    const [colorEdit, setColor] = React.useState<string | null>(null);
    const name = nameEdit ?? data?.name ?? '';
    const color = colorEdit ?? data?.primaryColor ?? '';

    const colorOk = color === '' || HEX.test(color);
    const dirty = (data?.name ?? '') !== name.trim() || (data?.primaryColor ?? '') !== color;

    return (
        <div className="mb-4 space-y-3">
            <p className="text-sm font-medium">{t('videoStyle.brand.title')}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="brand-name">{t('videoStyle.brand.name')}</Label>
                    <Input id="brand-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="brand-color">{t('videoStyle.brand.color')}</Label>
                    <div className="flex items-center gap-2">
                        <input
                            type="color"
                            aria-label={t('videoStyle.brand.color')}
                            value={HEX.test(color) ? color : '#2563eb'}
                            onChange={(e) => setColor(e.target.value.toUpperCase())}
                            className="h-9 w-10 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
                        />
                        <Input id="brand-color" dir="ltr" value={color} placeholder="#RRGGBB" aria-invalid={!colorOk} onChange={(e) => setColor(e.target.value)} />
                    </div>
                </div>
            </div>
            <Button
                type="button"
                size="sm"
                disabled={!dirty || !colorOk || save.isPending}
                onClick={() => save.mutate({ name: name.trim() || null, primaryColor: color || null })}
            >
                {t('videoStyle.brand.save')}
            </Button>
        </div>
    );
}
