import type { SupabaseClient } from "@supabase/supabase-js";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";

/**
 * Returns the cohort of the stored plan. An inactive plan still counts,
 * because its registrations stay in the inbox.
 * Tolerant: a missing table or a crude mock means no plan.
 */
export async function registrationBundlePlanCohortId(supabase: SupabaseClient): Promise<string | null> {
  try {
    const ref = await loadBundlePlanRef(supabase);
    return ref?.cohortId ?? null;
  } catch {
    return null;
  }
}

export async function registrationBundlePlanExists(supabase: SupabaseClient): Promise<boolean> {
  return (await registrationBundlePlanCohortId(supabase)) != null;
}
