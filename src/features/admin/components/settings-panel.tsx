'use client';

import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type { AdminSettings } from '@/features/admin/services/settings.admin.service';

/**
 * Read-only settings panel. The configuration summary comes first: a setting is
 * only meaningful next to the environment it applies to.
 */
export function SettingsPanel({ settings }: { settings: AdminSettings }) {
    const t = useTranslations('admin');
    const locale = useUrlLocale();

    const formatDate = (iso: string): string =>
        new Intl.DateTimeFormat(formatLocaleTag(locale), {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(iso));

    const entries = Object.entries(settings.settings);
    const flags: Array<[string, boolean]> = [
        [t('pages.settings.config.ai'), settings.config.aiConfigured],
        [t('pages.settings.config.stripe'), settings.config.stripeConfigured],
        [t('pages.settings.config.cloudinary'), settings.config.cloudinaryConfigured],
        [t('pages.settings.config.sentry'), settings.config.sentryConfigured],
    ];

    return (
        <section className="space-y-6">
            <div className="space-y-1 text-sm">
                <h2 className="font-semibold">{t('pages.settings.config.title')}</h2>
                <p>
                    {t('pages.settings.config.environment')}: {settings.config.environment}
                </p>
                <ul className="space-y-1">
                    {flags.map(([label, on]) => (
                        <li key={label} className="flex items-center gap-2">
                            <StatusBadge
                                status={on ? 'ok' : 'disabled'}
                                label={on ? t('pages.settings.yes') : t('pages.settings.no')}
                            />
                            <span className="text-xs text-muted-foreground">{label}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <div className="space-y-2">
                <h2 className="text-sm font-semibold">{t('pages.settings.values.title')}</h2>
                {settings.updatedAt ? (
                    <p className="text-xs text-muted-foreground">
                        {t('pages.settings.updatedAt', { when: formatDate(settings.updatedAt) })}
                    </p>
                ) : null}
                {entries.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('pages.settings.empty')}</p>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <th className="py-2 pe-3 text-start">{t('pages.settings.columns.key')}</th>
                                <th className="py-2 text-start">{t('pages.settings.columns.value')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.map(([key, value]) => (
                                <tr key={key} className="border-b">
                                    <td className="py-2 pe-3 font-mono text-xs">{key}</td>
                                    <td className="py-2">
                                        {value === null || value === '' ? (
                                            <span className="text-muted-foreground">
                                                {t('pages.settings.unset')}
                                            </span>
                                        ) : (
                                            String(value)
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </section>
    );
}
