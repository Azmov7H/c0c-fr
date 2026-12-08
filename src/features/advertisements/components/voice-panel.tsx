'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Loader2, Mic2 } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { toApiError } from '@/lib/api-error';

import {
    useGenerateVoice,
    useSetVoice,
    useVoiceoverOptions,
} from '../hooks/use-advertisements';
import { useProject } from '@/features/projects/hooks/use-projects';

import { voiceSourceLabel } from '../lib/labels';
import type { AdvertisementDetail, VoiceSource } from '../types';
import { GateError } from './gate-error';

const SOURCES: readonly VoiceSource[] = ['none', 'existing', 'generated'];
/** Shown, labelled unavailable, while no provider-verified locale exists. Never mapped to another dialect. */
const UNAVAILABLE_DIALECTS = ['ar-EG', 'ar-XA', 'en-US'] as const;

/**
 * A voice as a person reads it: the provider's short name, without its locale,
 * engine prefix or style suffix. Edge sends `ar-EG-ShakirNeural`, NVIDIA sends
 * `Magpie-Multilingual.AR-XA.Sofia`, and both have to read as a name in the same
 * dropdown.
 */
const voiceLabel = (id: string): string =>
    id
        .replace(/^Magpie-Multilingual\.[A-Za-z-]+\./u, '')
        .replace(/^[a-z]{2}-[A-Z]{2}-/u, '')
        .replace(/Neural$/u, '')
        .replace(/\./gu, ' ');

export function VoicePanel({
    detail,
    playbackUrl,
    canEdit,
    compact = false,
    canGenerateMissing = true,
    generateLabel,
}: {
    detail: AdvertisementDetail;
    /** Generation-flow narration track: shown for playback when the ad has no attached audio. */
    playbackUrl?: string;
    canEdit: boolean;
    compact?: boolean;
    /** WP5: false when every stored segment is still valid for the script. */
    canGenerateMissing?: boolean;
    /** WP5: caller-provided label for the contract-aware generate action. */
    generateLabel?: string;
}) {
    const t = useTranslations('advertisements');
    const setVoice = useSetVoice(detail.advertisement.id);
    const generateVoice = useGenerateVoice(detail.advertisement.id);
    const optionsQuery = useVoiceoverOptions();
    // The dialect the script was written for. The advertisement record does not
    // carry it, so it is read from the project rather than guessed from the text.
    const projectQuery = useProject(detail.advertisement.projectId);
    const scriptDialect = projectQuery.data?.dialect;
    const [localeCode, setLocaleCode] = useState('');
    const [voiceId, setVoiceId] = useState('');
    const [speed, setSpeed] = useState(1);
    // The server-owned voice source is the single source of truth. React Query
    // invalidations refresh it after a mutation, so no mirrored state/effect.
    const active = detail.advertisement.voiceSource;
    const source = active;
    const pending = setVoice.isPending || generateVoice.isPending;

    // Capabilities come only from the authenticated backend probe. While D8 is
    // blocked the arrays are empty, so no locale/dialect/voice control renders.
    const speech = optionsQuery.data?.speech;
    const capabilitiesReady = Boolean(
        speech?.enabled && speech.locales.length > 0 && speech.voices.length > 0
    );
    const locales = useMemo(() => (capabilitiesReady ? speech!.locales : []), [capabilitiesReady, speech]);
    // What the stored narration was actually generated with. The pickers below
    // choose the NEXT generation, so without this line an Arabic project showed
    // whatever locale happened to sort first (Egyptian) next to a voice the
    // narration never used.
    const storedVoiceover = detail.advertisement.voiceover;
    const selectedLocale =
        locales.find((locale) => locale.code === localeCode) ??
        locales.find((locale) => locale.code === storedVoiceover?.locale) ??
        locales.find((locale) => locale.code === detail.advertisement.voiceLanguage) ??
        locales.find((locale) => locale.language === detail.advertisement.contentLanguage) ??
        locales[0];
    const voices = useMemo(
        () =>
            selectedLocale
                ? speech!.voices.filter((voice) => voice.locale === selectedLocale.code)
                : [],
        [speech, selectedLocale]
    );
    const selectedVoice =
        voices.find((voice) => voice.id === voiceId) ??
        voices.find((voice) => voice.id === storedVoiceover?.voiceId) ??
        // No pick and no stored narration: the payload names the voice its
        // provider will actually speak with, so the preselected name is not a
        // promise the provider can break. The male-first rule is only the
        // fallback for a payload that predates that field.
        voices.find((voice) => voice.id === selectedLocale?.defaultVoiceId) ??
        voices.find((voice) => voice.gender === 'male') ??
        voices[0];

    /** A dialect in the reader's language; the provider's English label is the fallback. */
    const dialectLabel = (code: string, fallback: string): string =>
        t.has(`voice.dialects.${code}` as never)
            ? t(`voice.dialects.${code}` as never)
            : fallback;

    const pickedDialectId = selectedLocale?.dialectId;
    const pickedDialectLabel = selectedLocale
        ? dialectLabel(selectedLocale.code, selectedLocale.dialectLabel ?? selectedLocale.code)
        : '';
    const scriptLocale = scriptDialect
        ? locales.find((locale) => locale.dialectId === scriptDialect)
        : undefined;
    const scriptDialectLabel = scriptDialect
        ? dialectLabel(scriptLocale?.code ?? '', scriptLocale?.dialectLabel ?? scriptDialect)
        : '';
    const dialectMismatch = Boolean(
        scriptDialect && pickedDialectId && scriptDialect !== pickedDialectId
    );
    const dialectNote = !selectedLocale
        ? null
        : !dialectMismatch
          ? pickedDialectId === 'msa'
              ? t('voice.meaning.msa')
              : t('voice.meaning.dialect', { dialect: pickedDialectLabel })
          : pickedDialectId === 'msa'
            ? t('voice.mismatch.formal', { script: scriptDialectLabel })
            : scriptDialect === 'msa'
              ? t('voice.mismatch.colloquial', { voice: pickedDialectLabel })
              : t('voice.mismatch.accent', {
                    script: scriptDialectLabel,
                    voice: pickedDialectLabel,
                });

    /** The voice's own name, then the gender the provider states for it. */
    const voiceOptionText = (voice: { id: string; gender?: 'male' | 'female' }): string => {
        const name = voiceLabel(voice.id);
        if (voice.gender === 'male') return `${name} — ${t('voice.gender.male')}`;
        if (voice.gender === 'female') return `${name} — ${t('voice.gender.female')}`;
        return name;
    };

    const generationOptions = useMemo(() => {
        if (!selectedLocale || !selectedVoice) return {};
        return {
            language: selectedLocale.language as 'ar' | 'en',
            locale: selectedLocale.code,
            ...(selectedLocale.dialectId ? { dialect: selectedLocale.dialectId } : {}),
            voiceId: selectedVoice.id,
            ...(speed !== 1 ? { speed } : {}),
        };
    }, [selectedLocale, selectedVoice, speed]);

    const choose = (next: VoiceSource) => {
        if (next === 'generated') {
            generateVoice.mutate(generationOptions);
            return;
        }
        setVoice.mutate(
            next === 'existing' && detail.audio
                ? { source: 'existing', audioId: detail.audio.id }
                : { source: 'none' }
        );
    };

    const retrySegment = (segmentId: string) => {
        generateVoice.mutate({ ...generationOptions, retrySegmentId: segmentId });
    };

    const generateError = generateVoice.error ? toApiError(generateVoice.error, '') : null;
    const voiceover = detail.advertisement.voiceover;
    const failedSegments = voiceover?.segments.filter((segment) => segment.status === 'failed') ?? [];
    const completedSegments =
        voiceover?.segments.filter((segment) => segment.status === 'completed').length ?? 0;

    return (
        <Card>
            <CardHeader className={compact ? 'pb-3' : undefined}>
                <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <Mic2 className="size-5" aria-hidden="true" />
                        {t('voice.title')}
                    </CardTitle>
                    <CardDescription>{t('voice.description')}</CardDescription>
                </div>
            </CardHeader>
            <CardContent className="space-y-3">
                <label className="block space-y-1.5">
                    <span className="text-xs font-medium">{t('voice.title')}</span>
                    <select
                        value={source}
                        onChange={(event) => choose(event.target.value as VoiceSource)}
                        disabled={!canEdit || pending}
                        aria-label={t('voice.title')}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                        {SOURCES.map((value) => (
                            <option
                                key={value}
                                value={value}
                                disabled={
                                    (value === 'existing' && !detail.audio) ||
                                    (value === 'generated' && !canGenerateMissing)
                                }
                            >
                                {voiceSourceLabel(t, value)}
                            </option>
                        ))}
                    </select>
                </label>

                {storedVoiceover ? (
                    <p className="text-xs text-muted-foreground" data-testid="stored-voice">
                        {t('voice.stored', {
                            locale: storedVoiceover.locale || storedVoiceover.language || '—',
                            voice: storedVoiceover.voiceId || '—',
                        })}
                    </p>
                ) : null}

                {storedVoiceover?.mixedVoices ? (
                    <p className="text-xs text-amber-600" role="status" data-testid="stored-mixed">
                        {t('voice.storedMixed')}
                    </p>
                ) : null}

                {capabilitiesReady ? (
                    <>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="block space-y-1.5">
                                <span className="text-xs font-medium">{t('voice.locale')}</span>
                                <select
                                    value={selectedLocale?.code ?? ''}
                                    onChange={(event) => {
                                        setLocaleCode(event.target.value);
                                        setVoiceId('');
                                    }}
                                    disabled={!canEdit || pending}
                                    aria-label={t('voice.locale')}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    {locales.map((locale) => (
                                        <option key={locale.code} value={locale.code}>
                                            {dialectLabel(locale.code, locale.dialectLabel ?? locale.code)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block space-y-1.5">
                                <span className="text-xs font-medium">{t('voice.voice')}</span>
                                <select
                                    value={selectedVoice?.id ?? ''}
                                    onChange={(event) => setVoiceId(event.target.value)}
                                    disabled={!canEdit || pending}
                                    aria-label={t('voice.voice')}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    {voices.map((voice) => (
                                        <option key={voice.id} value={voice.id}>
                                            {voiceOptionText(voice)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block space-y-1.5">
                                <span className="text-xs font-medium">{t('voice.speed')}</span>
                                <select
                                    value={String(speed)}
                                    onChange={(event) => setSpeed(Number(event.target.value))}
                                    disabled={!canEdit || pending}
                                    aria-label={t('voice.speed')}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="0.8">0.8x</option>
                                    <option value="0.9">0.9x</option>
                                    <option value="1">1x</option>
                                    <option value="1.1">1.1x</option>
                                    <option value="1.2">1.2x</option>
                                </select>
                            </label>
                        </div>
                        {dialectNote ? (
                            <p
                                role={dialectMismatch ? 'status' : 'note'}
                                className={
                                    dialectMismatch
                                        ? 'text-xs font-medium text-foreground'
                                        : 'text-xs text-muted-foreground'
                                }
                            >
                                {dialectNote}
                            </p>
                        ) : null}
                    </>
                ) : (
                    <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <label className="block space-y-1.5">
                                <span className="text-xs font-medium">{t('voice.locale')}</span>
                                <select
                                    value=""
                                    disabled
                                    aria-label={t('voice.locale')}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="">{t('voice.unavailableOption')}</option>
                                    {UNAVAILABLE_DIALECTS.map((code) => (
                                        <option key={code} value={code} disabled>
                                            {`${t(`voice.dialects.${code}`)} — ${t('voice.unavailable')}`}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block space-y-1.5">
                                <span className="text-xs font-medium">{t('voice.voice')}</span>
                                <select
                                    value=""
                                    disabled
                                    aria-label={t('voice.voice')}
                                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="">{t('voice.unavailableOption')}</option>
                                </select>
                            </label>
                        </div>
                        <p role="status" className="text-xs text-muted-foreground">
                            {optionsQuery.isPending
                                ? t('voice.checking')
                                : (speech?.note ?? t('voice.verifiedOnly'))}
                        </p>
                    </div>
                )}

                {detail.audio?.fileUrl ?? playbackUrl ? (
                    <div className="space-y-1.5">
                        <span className="text-xs font-medium">{t('voice.playback')}</span>
                        <audio
                            aria-label={t('voice.playback')}
                            controls
                            dir="ltr"
                            preload="none"
                            src={detail.audio?.fileUrl ?? playbackUrl}
                            className="w-full"
                        />
                    </div>
                ) : (
                    <Link
                        href={`/projects/${detail.advertisement.projectId}?tab=audio`}
                        className="flex text-xs underline underline-offset-4"
                    >
                        {t('voice.upload')}
                    </Link>
                )}

                {detail.audio && active !== 'existing' ? (
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={!canEdit || pending}
                        onClick={() => choose('existing')}
                    >
                        {t('voice.useExisting')}
                    </Button>
                ) : null}

                <Button
                    size="sm"
                    disabled={!canEdit || pending || !detail.script || !canGenerateMissing}
                    onClick={() => choose('generated')}
                >
                    {generateVoice.isPending && <Loader2 className="me-2 size-4 animate-spin" aria-hidden="true" />}
                    {generateLabel ??
                        (generateVoice.isPending ? t('voice.generating') : t('voice.generate'))}
                </Button>

                <p className="text-xs text-muted-foreground">
                    {t('voice.active', { source: voiceSourceLabel(t, active) })}
                </p>

                {voiceover ? (
                    <p aria-live="polite" className="text-xs text-muted-foreground">
                        {t('voice.segmentProgress', {
                            completed: completedSegments,
                            total: voiceover.segments.length,
                        })}
                    </p>
                ) : null}

                {failedSegments.length > 0 ? (
                    <Alert>
                        <AlertDescription>
                            {t('voice.partial', { count: failedSegments.length })}
                            <div className="mt-2 flex flex-wrap gap-2">
                                {failedSegments.map((segment) => (
                                    <Button
                                        key={segment.id}
                                        size="sm"
                                        variant="outline"
                                        disabled={!canEdit || pending}
                                        onClick={() => retrySegment(segment.id)}
                                    >
                                        {t('voice.retrySegment', { index: segment.index + 1 })}
                                    </Button>
                                ))}
                            </div>
                        </AlertDescription>
                    </Alert>
                ) : null}

                {generateError?.code === 'AI_VOICE_GATED' ? (
                    <Alert>
                        <AlertDescription>{t('voice.gated')}</AlertDescription>
                    </Alert>
                ) : null}
                <GateError error={setVoice.error} feature="ads.voice.upload" />
                <GateError error={generateVoice.error} feature="ads.voice.generate" />
            </CardContent>
        </Card>
    );
}
