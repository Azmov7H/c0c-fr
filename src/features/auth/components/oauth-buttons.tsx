import { getTranslations } from 'next-intl/server';

import { SERVER_API_URL } from '@/services/server-api';

interface OAuthProviderOption {
    id: string;
    label: string;
}

/**
 * Sign-in with a provider, rendered only when the API says it can actually do
 * it. The backend owns the list: a deployment without Google or GitHub
 * credentials renders nothing here rather than a button that dead-ends.
 *
 * The link is same-origin on purpose: the app's `/api/v1/*` rewrite proxies it
 * to the backend, so the callback lands on this host and the session cookie it
 * sets belongs to the app the user is signing in to.
 */
const loadProviders = async (): Promise<OAuthProviderOption[]> => {
    try {
        const response = await fetch(`${SERVER_API_URL}/api/v1/auth/oauth/providers`, {
            cache: 'no-store',
        });
        if (!response.ok) return [];
        const payload = (await response.json()) as { data?: { providers?: unknown } };
        const list = payload?.data?.providers;
        if (!Array.isArray(list)) return [];
        return list
            .filter(
                (row): row is OAuthProviderOption =>
                    typeof row === 'object' &&
                    row !== null &&
                    typeof (row as { id?: unknown }).id === 'string' &&
                    typeof (row as { label?: unknown }).label === 'string'
            )
            .map((row) => ({ id: row.id, label: row.label }));
    } catch {
        // A provider list that cannot be read is not a sign-in method: the email
        // form below is still there, so nothing is lost by showing no buttons.
        return [];
    }
};

export async function OAuthButtons({ returnTo = '/dashboard' }: { returnTo?: string }) {
    const providers = await loadProviders();
    if (providers.length === 0) return null;
    const t = await getTranslations('auth');

    return (
        <div className="space-y-3" data-testid="oauth-buttons">
            <div className="grid gap-2">
                {providers.map((provider) => (
                    <a
                        key={provider.id}
                        href={`/api/v1/auth/oauth/${encodeURIComponent(provider.id)}?returnTo=${encodeURIComponent(returnTo)}`}
                        className="inline-flex h-11 items-center justify-center rounded-md border border-border px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {t('oauth.continueWith', { provider: provider.label })}
                    </a>
                ))}
            </div>
            <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs uppercase tracking-wider text-muted-foreground">
                    {t('oauth.or')}
                </span>
                <span className="h-px flex-1 bg-border" />
            </div>
        </div>
    );
}
