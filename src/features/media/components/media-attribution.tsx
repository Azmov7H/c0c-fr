'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { UnsplashAttribution } from '@/features/images/components/unsplash-attribution';
import { commonsMetadataOf, unsplashMetadataOf } from '@/features/images/types';

/**
 * The credit a stored image owes, whichever source it came from.
 *
 * An Unsplash photo names a photographer and a profile; a Wikimedia Commons file names an
 * author, a license and the file page. Reading the provider from the asset's own metadata is
 * what lets a scene that stock photography could not cover still show its source honestly.
 */
export function MediaAttribution({
    metadata,
    className,
}: {
    metadata: Record<string, unknown> | undefined;
    className?: string;
}) {
    // Every hook runs before the first return: the credit a photo owes changes with its provider,
    // and a hook called after an early return changes the hook order between renders.
    const t = useTranslations('media');
    const unsplash = unsplashMetadataOf(metadata);
    if (unsplash) return <UnsplashAttribution photo={unsplash} className={className} />;

    const commons = commonsMetadataOf(metadata);
    if (!commons) return null;

    const linkClass = 'underline underline-offset-2 hover:text-foreground';
    const license = commons.license || t('attribution.licenseUnknown');

    return (
        <p className={cn('text-xs text-muted-foreground', className)}>
            {t('attribution.credit')}{' '}
            <span>{commons.author || t('attribution.unknownAuthor')}</span>
            {' · '}
            <span>{license}</span>
            {' · '}
            {commons.pageUrl ? (
                <a
                    href={commons.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                >
                    {t('attribution.viaCommons')}
                </a>
            ) : (
                <span>{t('attribution.viaCommons')}</span>
            )}
        </p>
    );
}
