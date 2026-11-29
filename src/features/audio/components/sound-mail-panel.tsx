'use client';

import { useRef, useState } from 'react';
import { Loader2, Sparkles, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    useGenerateSoundMail,
    useProjectAudio,
    useUploadAudioFile,
} from '@/features/audio/hooks/use-audio';
import { audioLayerOf } from '@/features/audio/types';
import { toApiError } from '@/lib/api-error';

const ALLOWED_MIME = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'];
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Sound Mail (a generated or uploaded project audio message). The standalone
 * /audio page redirects to /projects, so this panel is the only place the
 * feature can be reached: it is mounted in the project Audio tab.
 */
export function SoundMailPanel({ projectId }: { projectId: string }) {
    const t = useTranslations('audio');
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const audio = useProjectAudio(projectId);
    const generate = useGenerateSoundMail();
    const upload = useUploadAudioFile();
    const rows = (audio.data ?? []).filter(
        (row) => !row.isDeleted && audioLayerOf(row) === 'soundmail'
    );
    const busy = generate.isPending || upload.isPending;

    const onFile = (file: File | undefined) => {
        if (!file) return setError(t('validation.noFile'));
        if (!ALLOWED_MIME.includes(file.type)) {
            return setError(t('validation.unsupportedType', { type: file.type || 'unknown' }));
        }
        if (file.size > MAX_BYTES) return setError(t('validation.tooLarge'));
        setError(null);
        upload.mutate({ projectId, file, assetType: 'soundmail' });
    };

    const onGenerate = () => {
        setError(null);
        generate.mutate(
            { projectId, ...(text.trim() ? { text: text.trim() } : {}) },
            {
                onError: (err) => {
                    if (toApiError(err, '').code === 'AI_VOICE_GATED') {
                        setError(t('soundMail.gated'));
                    }
                },
            }
        );
    };

    return (
        <section
            id="sound-mail"
            className="space-y-3 rounded-xl border border-border/50 p-4"
            aria-labelledby="sound-mail-heading"
        >
            <div className="space-y-1">
                <h3 id="sound-mail-heading" className="text-sm font-semibold">
                    {t('soundMail.title')}
                </h3>
                <p className="text-xs text-muted-foreground">{t('soundMail.description')}</p>
            </div>
            <Label htmlFor="sound-mail-text" className="sr-only">
                {t('soundMail.textLabel')}
            </Label>
            <Textarea
                id="sound-mail-text"
                dir="auto"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder={t('soundMail.textPlaceholder')}
                className="min-h-24 resize-none"
            />
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="h-11" disabled={busy} onClick={onGenerate}>
                    {generate.isPending ? (
                        <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Sparkles className="me-2 size-4" aria-hidden="true" />
                    )}
                    {generate.isPending ? t('soundMail.generating') : t('soundMail.generate')}
                </Button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    aria-label={t('soundMail.uploadAria')}
                    onChange={(event) => onFile(event.target.files?.[0])}
                />
                <Button
                    variant="outline"
                    size="sm"
                    className="h-11"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                >
                    {upload.isPending ? (
                        <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Upload className="me-2 size-4" aria-hidden="true" />
                    )}
                    {upload.isPending ? t('soundMail.uploading') : t('soundMail.upload')}
                </Button>
            </div>
            {error ? (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            ) : null}
            {rows.map((row) => (
                <div key={row.id} className="space-y-2">
                    <Badge variant="outline">{row.source ?? t('studio.generatedFallback')}</Badge>
                    {row.fileUrl ? (
                        <audio
                            controls
                            dir="ltr"
                            preload="none"
                            src={row.fileUrl}
                            className="w-full"
                            aria-label={t('soundMail.playAria', { title: row.musicType || row.id })}
                        />
                    ) : null}
                </div>
            ))}
        </section>
    );
}
