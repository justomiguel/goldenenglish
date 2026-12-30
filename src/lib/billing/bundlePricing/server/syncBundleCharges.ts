import type { SupabaseClient } from "@supabase/supabase-js";
import { buildStudentBundleCharges } from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import { bundleMonthOf } from "@/lib/billing/bundlePricing/bundleMonths";
import { bundleChargeToRow } from "@/lib/billing/bundlePricing/bundleRows";
import {
  BundleDbFailure,
  allBundleRows,
  bundleCount,
  bundleDbFail,
  bundleToday,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlan } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { loadStudentBundleFacts } from "@/lib/billing/bundlePricing/server/loadStudentBundleFacts";
import type { BundlePlan } from "@/types/bundlePricing";

const BATCH = 50;

async function syncBatch(admin: SupabaseClient, plan: BundlePlan, studentIds: string[] | null, today: string) {
  const stale = await allBundleRows((a, b) => {
    let query = admin.from("student_bundle_sync_state").select("student_id, version, synced_version")
      .eq("cohort_id", plan.cohortId).eq("stale", true);
    if (studentIds) query = query.in("student_id", studentIds);
    return query.order("student_id").range(a, b);
  });
  const current = bundleMonthOf(today)!;
  let conflicts = 0;
  for (let i = 0; i < stale.length; i += BATCH) {
    const batch = stale.slice(i, i + BATCH);
    const facts = await loadStudentBundleFacts(admin, plan, batch.map((r) => String(r.student_id)));
    const results = await Promise.all(
      batch.map(async (row) => {
        const studentId = String(row.student_id);
        // The first sync fills every month. Later syncs keep past months.
        const from = Number(row.synced_version) > 0 ? current : undefined;
        const charges = buildStudentBundleCharges({ plan, studentId, ...facts.get(studentId)!, from });
        const { data, error } = await admin.rpc("bundle_replace_charges", {
          p_student_id: studentId,
          p_cohort_id: plan.cohortId,
          p_version: Number(row.version),
          p_from: from ? from.year * 12 + from.month : 0,
          p_charges: charges.map(bundleChargeToRow),
        });
        if (error) throw new BundleDbFailure(error);
        return data === true;
      }),
    );
    conflicts += results.filter((ok) => !ok).length;
  }
  return conflicts;
}

/**
 * Recomputes stale month charges. `null` covers every student.
 * Returns false when the sync failed. The rows stay stale for the next call.
 */
export async function syncBundleCharges(
  admin: SupabaseClient,
  studentIds: string[] | null = null,
): Promise<boolean> {
  if (studentIds && studentIds.length === 0) return true;
  try {
    const stale = await bundleCount(
      admin.from("student_bundle_sync_state").select("student_id", { count: "exact", head: true }).eq("stale", true),
    );
    if (stale === 0) return true;
    const today = bundleToday();
    const plan = await loadBundlePlan(admin, today);
    if (!plan?.isActive) return true;
    const scopes: (string[] | null)[] = studentIds ? [] : [null];
    for (let i = 0; studentIds && i < studentIds.length; i += 150) scopes.push(studentIds.slice(i, i + 150));
    for (const scope of scopes) {
      if ((await syncBatch(admin, plan, scope, today)) > 0) await syncBatch(admin, plan, scope, today);
    }
    return true;
  } catch (err) {
    await bundleDbFail("bundle.syncCharges", err, "bundle_save_failed");
    return false;
  }
}
