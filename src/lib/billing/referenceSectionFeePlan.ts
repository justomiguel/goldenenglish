import { hasBundlePlans } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { referenceBundlePlan } from "@/lib/billing/bundlePlanPeriod";
import { resolveEffectiveSectionFeePlan } from "@/lib/billing/resolveEffectiveSectionFeePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a bundle section before its first month uses the first charge.

/**
 * Plan that represents a section at (year, month).
 * A bundle section uses the reference charge. Other sections keep the effective plan.
 */
export function referenceSectionFeePlan(
  plans: readonly SectionFeePlan[],
  year: number,
  month: number,
): SectionFeePlan | null {
  if (hasBundlePlans(plans)) return referenceBundlePlan(plans, year, month);
  return resolveEffectiveSectionFeePlan(plans, year, month);
}
