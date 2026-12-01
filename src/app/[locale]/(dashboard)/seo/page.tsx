import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { getTranslations } from "@/i18n/server"
import { SeoView } from "@/features/seo/components/seo-view"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("seo")
  return {
    title: t("page.title"),
    description: t("page.metaDescription"),
  }
}

export default async function SeoPage() {
  const t = await getTranslations("seo")
  return (
    <div className="space-y-8">
      <PageHeader title={t("page.title")} description={t("page.description")} />
      <SeoView />
    </div>
  )
}
