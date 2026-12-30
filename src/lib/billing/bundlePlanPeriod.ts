import { isEmptyBundlePlan } from "@/lib/billing/isEmptyBundlePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

function ordinal(year: number, month: number): number {
  return year * 12 + month;
}

function planOrdinal(plan: SectionFeePlan): number {
  return ordinal(plan.effectiveFromYear, plan.effectiveFromMonth);
}

/** Real month charges, oldest first. */
function charges(plans: readonly SectionFeePlan[]): SectionFeePlan[] {
  return plans
    .filter((plan) => plan.bundleState && !isEmptyBundlePlan(plan))
    .sort((a, b) => planOrdinal(a) - planOrdinal(b));
}

/**
 * Charge that represents a section on a given month.
 * Before the first charge it is the first one. After the last charge it is the last one.
 */
export function referenceBundlePlan(
  plans: readonly SectionFeePlan[],
  year: number,
  month: number,
): SectionFeePlan | null {
  const list = charges(plans);
  if (list.length === 0) return plans.find(isEmptyBundlePlan) ?? null;
  const at = ordinal(year, month);
  return list.find((plan) => planOrdinal(plan) >= at) ?? list[list.length - 1];
}

/** Year to show. A section whose charges all start in a later year shows that year. */
export function bundleDisplayYear(plans: readonly SectionFeePlan[], todayYear: number): number {
  const first = charges(plans)[0];
  return first && first.effectiveFromYear > todayYear ? first.effectiveFromYear : todayYear;
}
