'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useChannel, useLinkChannel, useUnlinkChannel } from '../hooks/use-settings';

/** Link a public YouTube channel. The server reads public data only and uses it for scripts and video style. */
export function ChannelLink() {
    const t = useTranslations('settings');
    const { data } = useChannel();
    const link = useLinkChannel();
    const unlink = useUnlinkChannel();
    const [url, setUrl] = React.useState('');

    return (
        <div className="mb-4 space-y-2">
            <Label htmlFor="channel-url">{t('videoStyle.channel.title')}</Label>
            <p className="text-xs text-muted-foreground">{t('videoStyle.channel.hint')}</p>
            {data ? (
                <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{data.profile.name}</p>
                        {data.profile.topics.length > 0 && (
                            <p className="truncate text-xs text-muted-foreground">
                                {t('videoStyle.channel.topics')}: {data.profile.topics.join(', ')}
                            </p>
                        )}
                    </div>
                    <Button type="button" size="sm" variant="outline" disabled={unlink.isPending} onClick={() => unlink.mutate()}>
                        {t('videoStyle.channel.unlink')}
                    </Button>
                </div>
            ) : (
                <div className="flex gap-2">
                    <Input id="channel-url" dir="ltr" value={url} placeholder={t('videoStyle.channel.placeholder')} onChange={(e) => setUrl(e.target.value)} />
                    <Button type="button" size="sm" disabled={url.trim().length < 3 || link.isPending} onClick={() => link.mutate(url.trim(), { onSuccess: () => setUrl('') })}>
                        {t('videoStyle.channel.link')}
                    </Button>
                </div>
            )}
        </div>
    );
}
