import type { SupabaseClient } from "@supabase/supabase-js";
import { effectiveAmountAfterScholarship } from "@/lib/billing/scholarshipPeriod";
import { fallbackFullMonthProration } from "@/lib/billing/studentMonthlyPaymentsRowModel";
import {
  periodInAnnualSettlementCoverage,
  type AnnualSettlementCoverageRow,
} from "@/lib/billing/annualSettlementPeriod";
import {
  loadAnnualSettlementsForEnrollment,
  loadScholarshipRowsForEnrollment,
} from "@/lib/billing/resolveSectionPlanMonthlyAmountSupport";
import { isEmptyBundlePlan } from "@/lib/billing/isEmptyBundlePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { SectionPlanAmountResult } from "@/lib/billing/resolveSectionPlanMonthlyAmount";

/** Full-month bundle charge. Scholarships apply after. Included and review are not payable. */
export async function resolveBundleSectionPlanMonthlyAmount(
  supabase: SupabaseClient,
  plan: SectionFeePlan,
  enrollmentId: string | null,
  year: number,
  month: number,
  ignoreScholarships: boolean,
): Promise<SectionPlanAmountResult> {
  if (isEmptyBundlePlan(plan)) return { code: "no_plan" };
  if (plan.bundleState === "included") return { code: "bundle_included" };
  if (plan.bundleState === "needs_review") return { code: "bundle_month_review_pending" };

  let annualSettlementRows: AnnualSettlementCoverageRow[] = [];
  if (!ignoreScholarships && enrollmentId) {
    annualSettlementRows = await loadAnnualSettlementsForEnrollment(supabase, enrollmentId);
  }
  const annualSuppressesScholarship =
    !ignoreScholarships &&
    annualSettlementRows.some((row) => periodInAnnualSettlementCoverage(year, month, row));
  const scholarships =
    ignoreScholarships || annualSuppressesScholarship
      ? []
      : await loadScholarshipRowsForEnrollment(supabase, enrollmentId);
  const prorated = fallbackFullMonthProration(plan.monthlyFee);
  const adjusted = effectiveAmountAfterScholarship(prorated.amount, year, month, scholarships);
  return {
    code: "ok",
    amount: adjusted ?? prorated.amount,
    currency: plan.currency,
    proration: {
      numerator: prorated.numerator,
      denominator: prorated.denominator,
      full: prorated.full,
    },
  };
}
