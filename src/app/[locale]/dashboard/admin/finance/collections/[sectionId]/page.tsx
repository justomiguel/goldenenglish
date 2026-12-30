import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { resolveIsAdminSession } from "@/lib/auth/resolveIsAdminSession";
import { loadAdminSectionCollectionsView } from "@/lib/billing/loadAdminSectionCollectionsView";
import { resolveCollectionsViewPeriod } from "@/lib/billing/resolveCollectionsViewPeriod";
import { loadBillingCurrencySetting } from "@/lib/billing/loadBillingCurrencySetting";
import { loadSectionCollectionsScholarshipsList } from "@/lib/billing/loadSectionCollectionsScholarshipsList";
import { SectionCollectionsClient } from "@/components/dashboard/admin/finance/SectionCollectionsClient";
import { BundleMonthLabelsProvider } from "@/components/billing/BundleMonthLabels";
import { bundleMonthLabelsFromDict } from "@/lib/billing/bundleMonthLabelsFromDict";
import { ADMIN_TOUR_ANCHORS } from "@/lib/admin-tutorials/selectors";
import { AdminBackLink } from "@/components/dashboard/AdminBackLink";
import { AdminPageHeader } from "@/components/dashboard/AdminPageHeader";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface PageProps {
  params: Promise<{ locale: string; sectionId: string }>;
  searchParams: Promise<{ year?: string }>;
}

export default async function AdminCollectionsSectionPage({
  params,
  searchParams,
}: PageProps) {
  const { locale, sectionId } = await params;
  const search = await searchParams;
  const dict = await getDictionary(locale);
  const d = dict.admin.finance.collections;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/login`);
  const isAdmin = await resolveIsAdminSession(supabase, user.id);
  if (!isAdmin) redirect(`/${locale}/dashboard`);

  const period = await resolveCollectionsViewPeriod({
    supabase,
    explicitYear: search.year,
    sectionId,
  });
  const year = period.year;

  const [view, billingCurrency, sectionScholarships] = await Promise.all([
    loadAdminSectionCollectionsView(supabase, sectionId, {
      todayYear: year,
      todayMonth: period.todayMonth,
    }),
    loadBillingCurrencySetting(supabase),
    loadSectionCollectionsScholarshipsList(supabase, sectionId),
  ]);
  if (!view) notFound();

  const overviewHref = `/${locale}/dashboard/admin/finance/collections?cohort=${view.cohortId}&year=${year}`;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <AdminBackLink href={overviewHref}>{d.matrix.back}</AdminBackLink>
        <AdminPageHeader
          title={view.sectionName}
          lead={`${view.cohortName} · ${year}`}
          iconId="finance"
          tourAnchor={ADMIN_TOUR_ANCHORS.sectionCollectionsTitle}
        />
      </div>
      <BundleMonthLabelsProvider labels={bundleMonthLabelsFromDict(dict)}>
      <SectionCollectionsClient
        view={view}
        sectionScholarships={sectionScholarships}
        dict={d}
        billingLabels={dict.admin.billing}
        locale={locale}
        currency={billingCurrency.currency}
        monthlyFeeChargeEditorDict={dict.dashboard.academicSectionPage.monthlyFeeChargeMode}
        advancePaymentEditorDict={dict.dashboard.academicSectionPage.allowAdvanceMonthlyPayment}
      />
      </BundleMonthLabelsProvider>
    </div>
  );
}
