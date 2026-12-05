'use client';

import { useTranslations } from 'next-intl';

import { formatLocaleTag } from '@/lib/format';
import { useUrlLocale } from '@/i18n/locale';
import { StatusBadge } from '@/features/admin/components/status-badge';
import type { AdminSystemHealth } from '@/features/admin/services/system-health.admin.service';

/**
 * Read-only health panel. The status and the alerts come first because they are
 * the answer; everything below is the evidence behind it.
 */
export function SystemHealthPanel({ health }: { health: AdminSystemHealth }) {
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

    const minutes = Math.round(health.instance.uptimeMs / 60_000);
    const configured = (value: boolean): string =>
        value ? t('pages.systemHealth.yes') : t('pages.systemHealth.no');

    const capabilities: Array<[string, boolean]> = [
        [t('pages.systemHealth.capabilities.text'), health.dependencies.ai.text],
        [t('pages.systemHealth.capabilities.image'), health.dependencies.ai.image],
        [t('pages.systemHealth.capabilities.audio'), health.dependencies.ai.audio],
        [t('pages.systemHealth.capabilities.video'), health.dependencies.ai.video],
    ];

    return (
        <section className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={health.status} />
                <span className="text-xs text-muted-foreground">
                    {t('pages.systemHealth.checkedAt', { when: formatDate(health.checkedAt) })}
                </span>
                <span className="text-xs text-muted-foreground">
                    {t('pages.systemHealth.uptime', { minutes })}
                </span>
            </div>

            <div className="space-y-2">
                <h2 className="text-sm font-semibold">{t('pages.systemHealth.alerts.title')}</h2>
                {health.alerts.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        {t('pages.systemHealth.alerts.none')}
                    </p>
                ) : (
                    <ul className="space-y-1 text-sm">
                        {health.alerts.map((alert) => (
                            <li key={alert.signal} className="flex items-center gap-2">
                                <StatusBadge status={alert.severity} label={alert.severity} />
                                <span>{alert.signal}</span>
                                <span className="text-xs text-muted-foreground">{alert.threshold}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1 text-sm">
                    <h2 className="font-semibold">{t('pages.systemHealth.dependencies.title')}</h2>
                    <p>
                        {t('pages.systemHealth.dependencies.database')}: {health.dependencies.database.state}
                    </p>
                    <p>
                        {t('pages.systemHealth.dependencies.rateLimit')}: {health.dependencies.rateLimit.driver}
                        {health.dependencies.rateLimit.source
                            ? ` (${health.dependencies.rateLimit.source})`
                            : ''}
                    </p>
                    <p>
                        {t('pages.systemHealth.dependencies.stripe')}: {configured(health.dependencies.stripe.configured)}
                    </p>
                    <p>
                        {t('pages.systemHealth.dependencies.cloudinary')}:{' '}
                        {configured(health.dependencies.cloudinary.configured)}
                    </p>
                    <p>
                        {t('pages.systemHealth.dependencies.sentry')}: {configured(health.dependencies.sentry.configured)}
                    </p>
                </div>

                <div className="space-y-1 text-sm">
                    <h2 className="font-semibold">{t('pages.systemHealth.ai.title')}</h2>
                    <p>
                        {t('pages.systemHealth.ai.primary')}: {health.dependencies.ai.primaryProvider}
                    </p>
                    <p>
                        {t('pages.systemHealth.ai.fallback')}:{' '}
                        {health.dependencies.ai.fallbackProvider ?? t('pages.systemHealth.none')}
                        {health.dependencies.ai.fallbackEnabled ? '' : ` (${t('pages.systemHealth.ai.disabled')})`}
                    </p>
                    <ul className="space-y-1">
                        {capabilities.map(([label, available]) => (
                            <li key={label} className="flex items-center gap-2">
                                <StatusBadge
                                    status={available ? 'ok' : 'disabled'}
                                    label={available ? t('pages.systemHealth.yes') : t('pages.systemHealth.no')}
                                />
                                <span className="text-xs text-muted-foreground">{label}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="space-y-1 text-sm">
                    <h2 className="font-semibold">{t('pages.systemHealth.queues.title')}</h2>
                    <p>{t('pages.systemHealth.queues.queued')}: {health.queues.queued}</p>
                    <p>{t('pages.systemHealth.queues.processing')}: {health.queues.processing}</p>
                    <p>{t('pages.systemHealth.queues.completed24h')}: {health.queues.completed24h}</p>
                    <p>{t('pages.systemHealth.queues.failed24h')}: {health.queues.failed24h}</p>
                    <p>{t('pages.systemHealth.queues.stale')}: {health.queues.staleProcessing}</p>
                </div>
            </div>

            <div className="space-y-2">
                <h2 className="text-sm font-semibold">{t('pages.systemHealth.endpoints.title')}</h2>
                {health.performance.endpoints.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('pages.systemHealth.endpoints.empty')}</p>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <th className="py-2 pe-3 text-start">{t('pages.systemHealth.endpoints.route')}</th>
                                <th className="py-2 pe-3 text-start">p50</th>
                                <th className="py-2 pe-3 text-start">p95</th>
                                <th className="py-2 text-start">p99</th>
                            </tr>
                        </thead>
                        <tbody>
                            {health.performance.endpoints.map((endpoint) => (
                                <tr key={endpoint.route} className="border-b">
                                    <td className="py-2 pe-3 font-mono text-xs">{endpoint.route}</td>
                                    <td className="py-2 pe-3">{endpoint.p50}ms</td>
                                    <td className="py-2 pe-3">{endpoint.p95}ms</td>
                                    <td className="py-2">{endpoint.p99}ms</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            <div className="space-y-2">
                <h2 className="text-sm font-semibold">{t('pages.systemHealth.llm.title')}</h2>
                {health.performance.llm.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('pages.systemHealth.llm.empty')}</p>
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                <th className="py-2 pe-3 text-start">{t('pages.systemHealth.llm.model')}</th>
                                <th className="py-2 pe-3 text-start">{t('pages.systemHealth.llm.calls')}</th>
                                <th className="py-2 pe-3 text-start">{t('pages.systemHealth.llm.errors')}</th>
                                <th className="py-2 text-start">p95</th>
                            </tr>
                        </thead>
                        <tbody>
                            {health.performance.llm.map((model) => (
                                <tr key={model.model} className="border-b">
                                    <td className="py-2 pe-3 font-mono text-xs">{model.model}</td>
                                    <td className="py-2 pe-3">{model.calls}</td>
                                    <td className="py-2 pe-3">{model.errors}</td>
                                    <td className="py-2">{model.p95}ms</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </section>
    );
}
