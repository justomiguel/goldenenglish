import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleFail } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlan, loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import type { BundlePlan } from "@/types/bundlePricing";

/** Loads the plan when this cohort owns it. Never creates or moves a plan. */
export async function requireOwnedBundlePlan(
  admin: SupabaseClient,
  cohortId: string,
  scope: string,
): Promise<{ ok: true; plan: BundlePlan } | BundleFailure> {
  const ref = await loadBundlePlanRef(admin);
  if (!ref || ref.cohortId !== cohortId) {
    return bundleFail(scope, "bundle_not_available", { cohortId });
  }
  const plan = await loadBundlePlan(admin);
  if (!plan || plan.cohortId !== cohortId) {
    return bundleFail(scope, "bundle_quote_unavailable", { cohortId });
  }
  return { ok: true, plan };
}
