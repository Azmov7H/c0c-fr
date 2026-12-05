'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useChannel, useChannelNarration, useLinkChannel, useSetChannelNarration, useUnlinkChannel } from '../hooks/use-settings';

/** The pace range the backend validates, matching the voice panel's slider. */
const PACE_MIN = 0.7;
const PACE_MAX = 1.3;
const PACE_DEFAULT = 1;
const PACE_STEP = 0.05;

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
            {data ? <ChannelPace /> : null}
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

/**
 * The channel's narration pace. The value the channel sets wins over the
 * language default, so this is the control that makes a channel's voice-over
 * sound like that channel instead of like every other one.
 */
function ChannelPace() {
    const t = useTranslations('settings');
    const { data } = useChannelNarration();
    const save = useSetChannelNarration();
    const current = data?.speed ?? PACE_DEFAULT;

    return (
        <div className="mb-4 space-y-1">
            <div className="flex items-center justify-between gap-3">
                <Label htmlFor="channel-pace">{t('videoStyle.channel.pace')}</Label>
                <span className="text-xs font-medium tabular-nums">{current.toFixed(2)}x</span>
            </div>
            <input
                id="channel-pace"
                type="range"
                min={PACE_MIN}
                max={PACE_MAX}
                step={PACE_STEP}
                value={current}
                disabled={save.isPending}
                onChange={(event) => save.mutate({ speed: Number(event.target.value) })}
                className="w-full"
                aria-label={t('videoStyle.channel.pace')}
            />
            <p className="text-xs text-muted-foreground">{t('videoStyle.channel.paceHint')}</p>
        </div>
    );
}
