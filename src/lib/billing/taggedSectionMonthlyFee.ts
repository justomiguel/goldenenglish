import { isEmptyBundlePlan } from "@/lib/billing/isEmptyBundlePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

export type TaggedSectionMonthlyFee = {
  amount: number | null;
  currency: string | null;
};

/**
 * Reference amount for a tagged bundle plan.
 * Included is 0. Review and a missing charge have no payable amount.
 */
export function taggedSectionMonthlyFee(plan: SectionFeePlan | null): TaggedSectionMonthlyFee {
  if (!plan || isEmptyBundlePlan(plan)) {
    return { amount: null, currency: plan?.currency ?? null };
  }
  if (plan.bundleState === "needs_review") {
    return { amount: null, currency: plan.currency };
  }
  if (plan.bundleState === "included") {
    return { amount: 0, currency: plan.currency };
  }
  return { amount: plan.monthlyFee, currency: plan.currency };
}
