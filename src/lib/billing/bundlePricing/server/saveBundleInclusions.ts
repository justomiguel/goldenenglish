import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { validateBundleInclusions } from "@/lib/billing/bundlePricing/validateBundlePlan";
import { bundleDbFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { afterBundlePlanChange } from "@/lib/billing/bundlePricing/server/afterBundlePlanChange";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";

/** Replaces the included sections of one section. */
export async function saveBundleInclusions(
  admin: SupabaseClient,
  cohortId: string,
  sectionId: string,
  includedIds: string[],
): Promise<{ ok: true } | BundleFailure> {
  const scope = "bundle.saveInclusions";
  try {
    const owned = await requireOwnedBundlePlan(admin, cohortId, scope);
    if (!owned.ok) return owned;
    const checked = validateBundleInclusions(owned.plan, sectionId, includedIds);
    if (!checked.ok) return checked;
    await bundleRows(
      admin.from("cohort_bundle_included_sections").delete().eq("section_id", sectionId).select("section_id"),
    );
    if (checked.includedIds.length > 0) {
      await bundleRows(
        admin
          .from("cohort_bundle_included_sections")
          .insert(
            checked.includedIds.map((id) => ({
              plan_id: owned.plan.id,
              section_id: sectionId,
              included_section_id: id,
            })),
          )
          .select("section_id"),
      );
    }
    await afterBundlePlanChange(admin);
    return { ok: true };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { cohortId, sectionId });
  }
}
