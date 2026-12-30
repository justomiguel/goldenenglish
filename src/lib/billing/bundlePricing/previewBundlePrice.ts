import { evaluateBundlePrice } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import type { BundleEvaluation, BundlePlan } from "@/types/bundlePricing";

/** Live preview for a sample selection. Empty selection returns null. */
export function previewBundlePrice(plan: BundlePlan, sectionIds: string[]): BundleEvaluation | null {
  if (sectionIds.length === 0) return null;
  return evaluateBundlePrice({ plan, sectionIds });
}
