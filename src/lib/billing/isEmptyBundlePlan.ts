import type { SectionFeePlan } from "@/types/sectionFeePlan";

/** True when the plan is the placeholder for a covered section with no month charge. */
export function isEmptyBundlePlan(plan: Pick<SectionFeePlan, "id" | "sectionId" | "bundleState">): boolean {
  return Boolean(plan.bundleState) && plan.id === `bundle:${plan.sectionId}`;
}
