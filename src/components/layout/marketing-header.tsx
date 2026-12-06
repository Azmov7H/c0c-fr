import { MarketingCtaLink } from "@/components/layout/marketing-cta"
import { LocaleSwitcher } from "@/components/layout/locale-switcher"
import { ThemeQuickToggle } from "@/components/theme-quick-toggle"
import { getLocale, getTranslations } from "@/i18n/server"
import { publicUrl } from "@/lib/public-routes"

/**
 * Marketing header. Every link here resolves to a real target (T11 AC2):
 * the three anchors exist on the landing page (`#assets`, `#how-it-works`,
 * `#pricing` — written as `/#…` so they also work from /privacy and /terms,
 * which share this layout), and the CTAs point at /login and /signup.
 *
 * The old "Get Started" → /signup link was correct here all along — it was
 * /signup itself that did not exist. It does now.
 *
 * T20: plain anchors, not `next/link`. The marketing chrome is server-rendered
 * and these targets are either same-page anchors or a route-group boundary
 * (/login, /signup, /pricing) where a document navigation is indistinguishable
 * to the visitor — while the App Router link component is a ~3 kB gzip client
 * chunk on the one route with the tightest budget.
 */
export async function MarketingHeader() {
    // AR-022: the marketing chrome is server-rendered (it has no client
    // runtime at all — that is what the 140 kB landing budget buys), so the
    // copy is read from the catalog on the server.
    const t = await getTranslations("common")
    const locale = await getLocale()
    const assetsHref = `${publicUrl("/", locale)}#assets`
    const howItWorksHref = `${publicUrl("/", locale)}#how-it-works`

    return (
        <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/60 backdrop-blur-md">
            <div className="container mx-auto flex h-14 max-w-screen-2xl items-center px-4 md:px-6">
                <div className="flex md:flex-1">
                    <a href={publicUrl("/", locale)} className="flex items-center space-x-2" aria-label="Avyra">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
<img src="/brand/avyra-mark.svg" alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
                        <span className="hidden font-bold sm:inline-block">
                            Avyra
                        </span>
                    </a>
                </div>

                <nav
                    aria-label={t("marketing.navLabel")}
                    className="hidden md:flex flex-1 items-center justify-center space-x-6 text-sm font-medium"
                >
                    <a href={assetsHref} className="transition-colors hover:text-foreground/80 text-foreground/60">
                        {t("marketing.nav.assets")}
                    </a>
                    <a href={howItWorksHref} className="transition-colors hover:text-foreground/80 text-foreground/60">
                        {t("marketing.nav.howItWorks")}
                    </a>
                    <a href={publicUrl("/pricing", locale)} className="transition-colors hover:text-foreground/80 text-foreground/60">
                        {t("marketing.nav.pricing")}
                    </a>
                </nav>

                <div className="flex flex-1 items-center justify-end space-x-2 sm:space-x-4">
                    <ThemeQuickToggle />
                    {/* FR-1: the language switch is reachable from the marketing header. */}
                    <LocaleSwitcher />
                    <MarketingCtaLink href="/login" variant="ghost">
                        {t("marketing.action.logIn")}
                    </MarketingCtaLink>
                    <MarketingCtaLink href="/signup">{t("marketing.action.getStarted")}</MarketingCtaLink>
                </div>
            </div>
        </header>
    )
}
