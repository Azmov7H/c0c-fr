/**
 * Admin system settings (c0c-bake `GET /admin/settings`).
 *
 * The allowlisted platform settings and the configuration summary beside them.
 * Read only: a change here is a platform-wide effect, and the write path needs a
 * reason and a step-up, so it stays on the backend until there is a UI for that.
 */

export interface AdminSettingsConfig {
    environment: string;
    aiConfigured: boolean;
    stripeConfigured: boolean;
    cloudinaryConfigured: boolean;
    sentryConfigured: boolean;
}

export interface AdminSettings {
    settings: Record<string, number | string | null>;
    config: AdminSettingsConfig;
    updatedAt: string | null;
}

export const EMPTY_SETTINGS: AdminSettings = {
    settings: {},
    config: {
        environment: 'unknown',
        aiConfigured: false,
        stripeConfigured: false,
        cloudinaryConfigured: false,
        sentryConfigured: false,
    },
    updatedAt: null,
};
