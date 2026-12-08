import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';

import { AppProviders } from '@/components/app-providers';
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
import { getLocale, getMessages, getTranslations } from '@/i18n/server';

/**
 * Auth pages are data-shaped: login/register mutations go through react-query
 * and SessionInitializer handles the "already signed in" redirect client-side
 * (the middleware covers document loads). See theme-provider.tsx for the
 * provider split rationale.
 */

/**
 * No auth page belongs in a search index (T12): they are linked from public
 * pages but exist to be used, not found. robots.ts disallows the paths as
 * well; a robots.txt block alone would still allow URL-only indexing, the
 * meta tag is what removes an already-indexed URL.
 */
export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

export default async function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // AR-009: the server reads the catalog directly — no provider, no client
    // runtime, and the string is rendered in the server's language.
    const t = await getTranslations('common');

    // AR-026: the auth cards are CLIENT components that read their own copy
    // (`useTranslations('auth')`). The provider wraps AppProviders because the
    // globally mounted socket bridge reads `common` for realtime toasts; it
    // carries only those two namespaces, not the whole catalog.
    const locale = await getLocale();
    const messages = await getMessages();

    return (
        <NextIntlClientProvider
            locale={locale}
            messages={{ auth: messages.auth, common: messages.common }}
        >
            <AppProviders>
                {/* FR-1: the language switch is reachable from the auth pages too, in
                    its own bar above the card. Fixed to the corner it overlapped the
                    provider buttons and read as part of them. */}
                <div className="flex justify-end px-4 py-3">
                    <LocaleSwitcher />
                </div>
                <a
                    href="#main-content"
                    className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
                >
                    {t('_a11y.skipToContent')}
                </a>
                <main id="main-content" tabIndex={-1}>
                    {children}
                </main>
            </AppProviders>
        </NextIntlClientProvider>
    );
}
