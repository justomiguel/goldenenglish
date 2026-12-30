import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { afterBundlePlanChange } from "@/lib/billing/bundlePricing/server/afterBundlePlanChange";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";

export type BundleSectionAssign = {
  sectionId: string;
  groupId: string | null;
  dropInEnabled: boolean;
};

/** Assigns sections of the plan cohort to groups and toggles drop-in. */
export async function assignBundleSections(
  admin: SupabaseClient,
  cohortId: string,
  rows: BundleSectionAssign[],
): Promise<{ ok: true } | BundleFailure> {
  const scope = "bundle.assignSections";
  try {
    const owned = await requireOwnedBundlePlan(admin, cohortId, scope);
    if (!owned.ok) return owned;
    const known = new Set(owned.plan.sections.map((s) => s.id));
    const groups = new Set(owned.plan.groups.map((g) => g.id));
    if (rows.some((r) => !known.has(r.sectionId))) {
      return bundleFail(scope, "bundle_cohort_mix", { cohortId });
    }
    if (rows.some((r) => r.groupId && !groups.has(r.groupId))) {
      return bundleFail(scope, "bundle_group_not_found", { cohortId });
    }
    if (rows.length === 0) return { ok: true };
    await bundleRows(
      admin.from("cohort_bundle_price_sections").upsert(
        rows.map((row) => ({
          section_id: row.sectionId,
          plan_id: owned.plan.id,
          group_id: row.groupId,
          drop_in_enabled: row.dropInEnabled === true,
        })),
        { onConflict: "section_id" },
      ),
    );
    await afterBundlePlanChange(admin);
    return { ok: true };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { cohortId });
  }
}
