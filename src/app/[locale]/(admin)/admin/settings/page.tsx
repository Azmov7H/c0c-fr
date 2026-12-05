import { serverGetEnvelope } from '@/lib/server-api';
import { getTranslations } from '@/i18n/server';
import { PageHeader } from '@/components/shared/page-header';
import { SettingsPanel } from '@/features/admin/components/settings-panel';
import {
    EMPTY_SETTINGS,
    type AdminSettings,
} from '@/features/admin/services/settings.admin.service';

/**
 * System settings (read only). Another sidebar route that answered 404. The
 * backend re-checks `settings.read`.
 */
export default async function SettingsPage() {
    let settings = EMPTY_SETTINGS;
    try {
        settings = await serverGetEnvelope<AdminSettings>('/admin/settings');
    } catch {
        settings = EMPTY_SETTINGS;
    }
    const t = await getTranslations('admin');
    return (
        <div className="space-y-4">
            <PageHeader
                title={t('pages.settings.title')}
                description={t('pages.settings.description')}
            />
            <SettingsPanel settings={settings} />
        </div>
    );
}
