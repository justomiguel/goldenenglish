import type { SupabaseClient } from "@supabase/supabase-js";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import type { BundleSnapshotMarker } from "@/types/bundlePricing";

/**
 * Tolerant side lookup for shared registration paths.
 * Returns the marker when the registration follows bundle rules.
 * The database guard blocks legacy writes when this lookup misses.
 */
export async function findBundleRegistration(
  admin: SupabaseClient,
  registrationId: string,
): Promise<BundleSnapshotMarker | null> {
  try {
    const { data } = await admin
      .from("registrations")
      .select("fee_snapshot")
      .eq("id", registrationId)
      .maybeSingle();
    return readBundleMarker((data as { fee_snapshot?: unknown } | null)?.fee_snapshot);
  } catch {
    return null;
  }
}

/** True when any of the sections belongs to the cohort with the active plan. */
export async function touchesBundleCohort(admin: SupabaseClient, sectionIds: string[]): Promise<boolean> {
  if (sectionIds.length === 0) return false;
  const ref = await loadBundlePlanRef(admin);
  if (!ref?.isActive) return false;
  try {
    const { data } = await admin
      .from("academic_sections")
      .select("id")
      .eq("cohort_id", ref.cohortId)
      .in("id", sectionIds)
      .limit(1);
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}
