import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { parseBundleAmount } from "@/lib/billing/bundlePricing/validateBundlePlan";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { afterBundlePlanChange } from "@/lib/billing/bundlePricing/server/afterBundlePlanChange";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";

export type BundlePlanSettingsInput = {
  isActive: boolean;
  dropInAmount: unknown;
  allowDiscountRequest: boolean;
};

/** Updates plan flags. Never inserts, moves, or deletes the plan row. */
export async function saveBundlePlanSettings(
  admin: SupabaseClient,
  cohortId: string,
  input: BundlePlanSettingsInput,
): Promise<{ ok: true } | BundleFailure> {
  const scope = "bundle.savePlanSettings";
  try {
    const owned = await requireOwnedBundlePlan(admin, cohortId, scope);
    if (!owned.ok) return owned;
    const raw = input.dropInAmount;
    const dropInAmount =
      raw === "" || raw == null ? null : parseBundleAmount(raw, owned.plan.currency, false);
    if (raw !== "" && raw != null && dropInAmount == null) {
      return bundleFail(scope, "bundle_amount_invalid", { cohortId });
    }
    await bundleRows(
      admin
        .from("cohort_bundle_price_plans")
        .update({
          is_active: input.isActive === true,
          drop_in_amount: dropInAmount,
          allow_discount_request: input.allowDiscountRequest === true,
        })
        .eq("id", owned.plan.id)
        .select("id"),
    );
    await afterBundlePlanChange(admin);
    return { ok: true };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { cohortId });
  }
}
