"use client";

import { BundleGroupEditor } from "@/components/organisms/BundleGroupEditor";
import { BundleInclusionsForm } from "@/components/organisms/BundleInclusionsForm";
import { BundlePlanSettingsForm } from "@/components/organisms/BundlePlanSettingsForm";
import { BundlePricePreview } from "@/components/organisms/BundlePricePreview";
import { BundleSectionAssignForm } from "@/components/organisms/BundleSectionAssignForm";
import { DropInBookingsPanel } from "@/components/organisms/DropInBookingsPanel";
import type { DropInBookingsPage } from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import type { Dictionary } from "@/types/i18n";
import type { BundlePlan } from "@/types/bundlePricing";

export function AcademicCohortPricingTab({
  locale,
  cohortId,
  plan,
  dropInPage,
  dict,
}: {
  locale: string;
  cohortId: string;
  plan: BundlePlan;
  dropInPage: DropInBookingsPage;
  dict: Dictionary["bundlePricing"];
}) {
  const copy = dict.setup;
  const errors = dict.errors;
  const open = plan.sections.filter((s) => !s.archived);
  return (
    <div className="space-y-10">
      <BundlePlanSettingsForm
        locale={locale}
        cohortId={cohortId}
        plan={plan}
        copy={copy}
        errors={errors}
      />
      <BundleGroupEditor
        locale={locale}
        cohortId={cohortId}
        currency={plan.currency}
        groups={plan.groups}
        copy={copy}
        errors={errors}
      />
      <BundleSectionAssignForm
        locale={locale}
        cohortId={cohortId}
        sections={plan.sections}
        groups={plan.groups}
        copy={copy}
        errors={errors}
      />
      <BundleInclusionsForm
        locale={locale}
        cohortId={cohortId}
        sections={open}
        copy={copy}
        errors={errors}
      />
      <BundlePricePreview locale={locale} plan={plan} copy={copy} shared={dict.shared} />
      <DropInBookingsPanel
        locale={locale}
        cohortId={cohortId}
        sections={plan.sections}
        initial={dropInPage}
        copy={copy}
        statusCopy={dict.shared.dropInStatus}
        errors={errors}
      />
    </div>
  );
}
