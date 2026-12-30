import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { validateBundleGroup, type BundleGroupInput } from "@/lib/billing/bundlePricing/validateBundlePlan";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { afterBundlePlanChange } from "@/lib/billing/bundlePricing/server/afterBundlePlanChange";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";

function groupRow(planId: string, group: BundleGroupInput, position: number) {
  return {
    plan_id: planId,
    name: group.name,
    description: group.description,
    role: group.role,
    count_unit: group.unit,
    tiers: group.tiers,
    addon_amount: group.addonAmount,
    review_with_other_programs: group.reviewWithOtherPrograms,
    position,
  };
}

/** Creates or updates one price group. */
export async function saveBundleGroup(
  admin: SupabaseClient,
  cohortId: string,
  input: BundleGroupInput & { id?: string | null },
): Promise<{ ok: true; id: string } | BundleFailure> {
  const scope = "bundle.saveGroup";
  try {
    const owned = await requireOwnedBundlePlan(admin, cohortId, scope);
    if (!owned.ok) return owned;
    const checked = validateBundleGroup(input, owned.plan.currency);
    if (!checked.ok) return checked;
    if (input.id) {
      if (!owned.plan.groups.some((g) => g.id === input.id)) {
        return bundleFail(scope, "bundle_group_not_found", { cohortId, groupId: input.id });
      }
      const current = owned.plan.groups.findIndex((g) => g.id === input.id);
      await bundleRows(
        admin
          .from("cohort_bundle_price_groups")
          .update(groupRow(owned.plan.id, checked.group, current < 0 ? 0 : current))
          .eq("id", input.id)
          .select("id"),
      );
      await afterBundlePlanChange(admin);
      return { ok: true, id: input.id };
    }
    const position = owned.plan.groups.length;
    const [row] = await bundleRows(
      admin.from("cohort_bundle_price_groups").insert(groupRow(owned.plan.id, checked.group, position)).select("id"),
    );
    await afterBundlePlanChange(admin);
    return { ok: true, id: String(row?.id ?? "") };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { cohortId });
  }
}

/** Deletes one price group. Sections lose the group through the foreign key. */
export async function deleteBundleGroup(
  admin: SupabaseClient,
  cohortId: string,
  groupId: string,
): Promise<{ ok: true } | BundleFailure> {
  const scope = "bundle.deleteGroup";
  try {
    const owned = await requireOwnedBundlePlan(admin, cohortId, scope);
    if (!owned.ok) return owned;
    if (!owned.plan.groups.some((g) => g.id === groupId)) {
      return bundleFail(scope, "bundle_group_not_found", { cohortId, groupId });
    }
    await bundleRows(admin.from("cohort_bundle_price_groups").delete().eq("id", groupId).select("id"));
    await afterBundlePlanChange(admin);
    return { ok: true };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { cohortId, groupId });
  }
}
