import { NextIntlClientProvider } from 'next-intl';

import { AppProviders } from '@/components/app-providers';
import { getLocale, getMessages } from '@/i18n/server';
import { ServerApiError, serverGet } from '@/lib/server-api';
import { isAdminRole } from '@/features/admin/lib/permissions';
import { AdminForbiddenPage } from '@/features/admin/components/admin-forbidden-page';
import { AdminLoadErrorPage } from '@/features/admin/components/admin-load-error-page';
import { AdminMeProvider } from '@/features/admin/components/admin-me-provider';
import { AdminShell } from '@/features/admin/components/admin-shell';
import { StepUpProvider } from '@/features/admin/lib/step-up-context';
import type { AdminMe } from '@/features/admin/types';

/**
 * `(admin)` route group layout — every admin route (`/admin`,
 * `/admin/users`, …) renders inside the admin shell: sidebar + header +
 * content (UI-UX-SPEC §2). The backend is authoritative:
 * `GET /api/v1/admin/me` decides whether the viewer may use the admin panel
 * at all (spec §2.4, §5.2) — a non-admin gets the neutral 403 page, and the
 * shell renders chrome only.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    let me: AdminMe | undefined;
    let loadFailed = false;
    try {
        me = await serverGet<AdminMe>('/admin/me');
    } catch (error) {
        // The backend is the authority on access, but only when it answers. An
        // explicit 401/403 is its answer ("not for you"); a timeout, a network
        // failure or a 5xx means we do not know yet, and telling an admin they
        // are forbidden because the API was slow is wrong. That case is a retry.
        const status = error instanceof ServerApiError ? error.status : undefined;
        loadFailed = status !== 401 && status !== 403;
    }
    // The (admin) group sits outside the dashboard and auth layouts, so it has to
    // mount the intl context and the app providers itself. Without them every
    // useTranslations() call in the shell throws during SSR and the page is the
    // error boundary.
    const locale = await getLocale();
    const messages = await getMessages();
    if (loadFailed) {
        return (
            <NextIntlClientProvider locale={locale} messages={messages}>
                <AppProviders>
                    <AdminLoadErrorPage />
                </AppProviders>
            </NextIntlClientProvider>
        );
    }
    if (!me || !isAdminRole(me.role)) {
        return (
            <NextIntlClientProvider locale={locale} messages={messages}>
                <AppProviders>
                    <AdminForbiddenPage />
                </AppProviders>
            </NextIntlClientProvider>
        );
    }
    return (
        <NextIntlClientProvider locale={locale} messages={messages}>
            <AppProviders>
                <StepUpProvider>
                    <AdminMeProvider value={me}>
                        <AdminShell>{children}</AdminShell>
                    </AdminMeProvider>
                </StepUpProvider>
            </AppProviders>
        </NextIntlClientProvider>
    );
}
