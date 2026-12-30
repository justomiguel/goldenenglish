import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerException } from "@/lib/logging/serverActionLog";

/** Recomputes bundle charges after an enrollment change. Never fails the mutation. */
export async function syncBundleChargesAfterEnrollment(studentIds: string[]): Promise<void> {
  const ids = [...new Set(studentIds.filter((id) => id.trim().length > 0))];
  if (ids.length === 0) return;
  try {
    const admin = await createAdminClient();
    await syncBundleCharges(admin, ids);
  } catch (err) {
    logServerException("syncBundleChargesAfterEnrollment", err, { studentCount: ids.length });
  }
}
