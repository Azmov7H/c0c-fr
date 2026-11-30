import type { Metadata } from 'next';

import { getTranslations } from '@/i18n/server';

import { GenerationWorkflow } from '@/features/generation/components/generation-workflow';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('generation');
    return {
        title: t('metadata.title'),
        description: t('metadata.description'),
    };
}

export default function CreatePage() {
    return <GenerationWorkflow />;
}
