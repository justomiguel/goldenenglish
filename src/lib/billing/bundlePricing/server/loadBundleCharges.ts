import type { SupabaseClient } from "@supabase/supabase-js";
import {
  EMPTY_BUNDLE_CHARGES,
  indexBundleCharges,
  type BundleChargeIndex,
} from "@/lib/billing/bundlePricing/bundleChargePlans";
import { BUNDLE_CHARGE_COLUMNS, mapBundleCharge } from "@/lib/billing/bundlePricing/bundleRows";
import { allBundleRows, bundleDbFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";
import { createAdminClient } from "@/lib/supabase/admin";
import type { BundleMonthCharge } from "@/types/bundlePricing";

/**
 * Syncs stale charges and reads them. Callers pass only ids that the session may read.
 * Without an active plan the index covers nothing.
 */
export async function loadBundleCharges(
  scope: { studentIds?: string[]; sectionIds?: string[] },
  client?: SupabaseClient,
): Promise<BundleChargeIndex> {
  if (scope.studentIds?.length === 0 || scope.sectionIds?.length === 0) return EMPTY_BUNDLE_CHARGES;
  let admin: SupabaseClient;
  try {
    admin = client ?? (await createAdminClient());
  } catch {
    return EMPTY_BUNDLE_CHARGES;
  }
  const ref = await loadBundlePlanRef(admin);
  if (!ref?.isActive) return EMPTY_BUNDLE_CHARGES;
  try {
    const [sections, plans] = await Promise.all([
      bundleRows(admin.from("academic_sections").select("id").eq("cohort_id", ref.cohortId).limit(1000)),
      bundleRows(admin.from("cohort_bundle_price_plans").select("currency").eq("id", ref.id)),
    ]);
    const wanted = scope.sectionIds ? new Set(scope.sectionIds) : null;
    const sectionIds = sections.map((s) => String(s.id)).filter((id) => !wanted || wanted.has(id));
    if (sectionIds.length === 0) return EMPTY_BUNDLE_CHARGES;
    const currency = String(plans[0].currency);

    const students = scope.studentIds ? [...new Set(scope.studentIds)] : null;
    await syncBundleCharges(admin, students);
    const batches: (string[] | null)[] = students ? [] : [null];
    for (let i = 0; students && i < students.length; i += 150) batches.push(students.slice(i, i + 150));
    const charges: BundleMonthCharge[] = [];
    for (const batch of batches) {
      const rows = await allBundleRows((a, b) => {
        let query = admin.from("student_bundle_month_charges").select(BUNDLE_CHARGE_COLUMNS)
          .eq("cohort_id", ref.cohortId).in("section_id", sectionIds);
        if (batch) query = query.in("student_id", batch);
        return query.order("student_id").order("section_id").order("year").order("month").range(a, b);
      });
      charges.push(...rows.map(mapBundleCharge));
    }
    return indexBundleCharges(sectionIds, currency, charges);
  } catch (err) {
    await bundleDbFail("bundle.loadCharges", err, "bundle_quote_unavailable");
    throw err;
  }
}
