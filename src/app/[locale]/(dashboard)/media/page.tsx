import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MediaLibrary } from '@/features/media/components/media-library';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('media');
    return {
        title: t('library.title'),
        description: t('library.description'),
    };
}

// The sidebar's Media Library entry used to redirect to /projects. The
// MediaLibrary component already has its own project picker, so mount it.
export default function MediaPage() {
    return <MediaLibrary />;
}
