import type { SupabaseClient } from "@supabase/supabase-js";
import { bundleDbFail } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlan, loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import {
  loadDropInBookingsPage,
  type DropInBookingsPage,
} from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import { optionalBundleClient } from "@/lib/billing/bundlePricing/server/optionalBundleClient";
import type { BundlePlan } from "@/types/bundlePricing";

/**
 * Loads the full plan only when this cohort owns it.
 * An inactive plan still loads. Other cohorts get null.
 */
export async function loadCohortBundlePlan(
  admin: SupabaseClient,
  cohortId: string,
): Promise<BundlePlan | null> {
  try {
    const ref = await loadBundlePlanRef(admin);
    if (!ref || ref.cohortId !== cohortId) return null;
    const plan = await loadBundlePlan(admin);
    return plan && plan.cohortId === cohortId ? plan : null;
  } catch (err) {
    await bundleDbFail("bundle.loadCohortPlan", err, "bundle_quote_unavailable", { cohortId });
    return null;
  }
}

/** Data of the pricing tab. Null hides the tab. */
export async function loadCohortPricingTab(
  cohortId: string,
): Promise<{ plan: BundlePlan; dropInPage: DropInBookingsPage } | null> {
  const admin = await optionalBundleClient();
  if (!admin) return null;
  try {
    const plan = await loadCohortBundlePlan(admin, cohortId);
    if (!plan) return null;
    const allowed = await assertAdmin().then(() => true, () => false);
    if (!allowed) return null;
    const dropInPage = await loadDropInBookingsPage(admin, cohortId);
    return dropInPage ? { plan, dropInPage } : null;
  } catch (err) {
    await bundleDbFail("bundle.loadPricingTab", err, "bundle_quote_unavailable", { cohortId });
    return null;
  }
}
