import { MetadataRoute } from 'next'

import { PUBLIC_ROUTES, absolutePublicUrl, alternateLanguages } from '@/lib/public-routes'
import { locales } from '@/i18n/routing'

/**
 * Generated from the public route table (T11) — every URL here resolves to a
 * real page, enforced by src/lib/public-routes.test.ts. `lastModified` comes
 * from each route's real `updatedAt`, not a build-time `new Date()`, which
 * would claim every page changed on every deploy.
 *
 * AR-007 — the sitemap is now locale-paired. Every public page is served in
 * every locale (SEO-REQUIREMENTS §3), so every entry carries the alternates
 * map that tells a crawler which URLs are the same page in which language.
 * A page that exists in one locale only would need its own list — the
 * `alternateLanguages` helper builds the map from the locale table, so the
 * two can never drift.
 */
export default function sitemap(): MetadataRoute.Sitemap {
    return PUBLIC_ROUTES.flatMap((route) =>
        locales.map((locale) => ({
            url: absolutePublicUrl(route.path, locale),
            lastModified: new Date(route.updatedAt),
            changeFrequency: route.changeFrequency,
            priority: route.priority,
            alternates: {
                // AR-025: the sitemap and the pages' hreflang pairs are the
                // SAME map, built by the same helper — including `x-default`.
                languages: alternateLanguages(route.path),
            },
        }))
    )
}
