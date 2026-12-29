import { notFound } from "next/navigation";
import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { resolveFirstRunWizardThemeId } from "@/lib/site/resolveFirstRunWizardThemeId";
import { loadEffectiveProperties } from "@/lib/theme/loadEffectiveProperties";
import { resolveBrandAssetUrl } from "@/lib/brand/resolveBrandAssetUrl";
import { buildPageMetadata } from "@/lib/metadata/buildPageMetadata";
import { AdminPageHeader } from "@/components/dashboard/AdminPageHeader";
import { GenericSiteLogo } from "@/components/organisms/pulsar/GenericSiteLogo";
import { SiteDataForm } from "@/components/dashboard/admin/site-data/SiteDataForm";
import { ADMIN_TOUR_ANCHORS } from "@/lib/admin-tutorials/selectors";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params;
  return buildPageMetadata(locale, (d) => d.dashboard.siteData.pageTitle);
}

export default async function AdminSiteDataPage({ params }: PageProps) {
  const { locale } = await params;
  await assertAdmin();
  const dict = await getDictionary(locale);
  const themeId = await resolveFirstRunWizardThemeId();
  if (!themeId) notFound();

  const { properties } = await loadEffectiveProperties();
  const labels = dict.dashboard.siteData;
  const logoUrl = resolveBrandAssetUrl(properties["app.logo.path"] ?? "", "");

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={labels.pageTitle}
        lead={labels.pageLead}
        iconId="siteData"
        tourAnchor={ADMIN_TOUR_ANCHORS.siteDataTitle}
      />
      <div data-tour={ADMIN_TOUR_ANCHORS.siteDataLogo}>
        <GenericSiteLogo
          locale={locale}
          themeId={themeId}
          logoUrl={logoUrl}
          fileUploadProgress={dict.common.fileUpload}
          labels={{
            title: labels.logoTitle,
            lead: labels.logoLead,
            save: labels.logoSave,
            saved: labels.saved,
            failed: labels.logoFailed,
          }}
        />
      </div>
      <SiteDataForm
        locale={locale}
        themeId={themeId}
        labels={labels}
        values={{
          name: properties["app.name"] ?? "",
          email: properties["contact.email"] ?? "",
          phone: properties["contact.phone"] ?? "",
          address: properties["contact.address"] ?? "",
          whatsapp: properties["social.whatsapp"] ?? "",
          instagram: properties["social.instagram"] ?? "",
          facebook: properties["social.facebook"] ?? "",
          youtube: properties["social.youtube"] ?? "",
          tiktok: properties["social.tiktok"] ?? "",
        }}
      />
    </div>
  );
}
