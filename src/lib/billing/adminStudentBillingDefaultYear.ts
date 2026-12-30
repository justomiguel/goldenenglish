import { hasBundlePlans } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { bundleDisplayYear } from "@/lib/billing/bundlePlanPeriod";
import type { AdminStudentBillingSectionBenefit } from "@/types/adminStudentBilling";

// REGRESSION CHECK: a billing tab whose bundle charges start next year opens that year.

type YearBenefit = Pick<AdminStudentBillingSectionBenefit, "bundleCovered" | "feePlans">;

/**
 * Year to open on the admin billing tab.
 * When every visible bundle section starts in a later year, open the earliest of those years.
 */
export function adminStudentBillingDefaultYear(
  benefits: readonly YearBenefit[],
  todayYear: number,
): number {
  const bundle = benefits.filter(
    (benefit) => benefit.bundleCovered === true || hasBundlePlans(benefit.feePlans),
  );
  if (bundle.length === 0) return todayYear;
  const years = bundle.map((benefit) => bundleDisplayYear(benefit.feePlans, todayYear));
  if (years.some((year) => year <= todayYear)) return todayYear;
  return Math.min(...years);
}
