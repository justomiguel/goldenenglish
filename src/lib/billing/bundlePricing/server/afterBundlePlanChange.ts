import type { SupabaseClient } from "@supabase/supabase-js";
import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";

/** Recomputes stale month charges after a plan edit. */
export async function afterBundlePlanChange(admin: SupabaseClient): Promise<void> {
  await syncBundleCharges(admin, null);
}
