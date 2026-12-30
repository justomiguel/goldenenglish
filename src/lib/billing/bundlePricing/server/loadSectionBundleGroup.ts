import type { SupabaseClient } from "@supabase/supabase-js";
import { bundleDbFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";

export type SectionBundleGroup = { groupId: string | null; groupName: string | null };

/** Tolerant lookup for the section fees panel. Other cohorts get null. */
export async function loadSectionBundleGroup(
  admin: SupabaseClient,
  cohortId: string,
  sectionId: string,
): Promise<SectionBundleGroup | null> {
  try {
    const ref = await loadBundlePlanRef(admin);
    if (!ref || ref.cohortId !== cohortId) return null;
    const [link] = await bundleRows(
      admin
        .from("cohort_bundle_price_sections")
        .select("group_id")
        .eq("section_id", sectionId)
        .eq("plan_id", ref.id),
    );
    const groupId = typeof link?.group_id === "string" ? link.group_id : null;
    if (!groupId) return { groupId: null, groupName: null };
    const [group] = await bundleRows(admin.from("cohort_bundle_price_groups").select("name").eq("id", groupId));
    return { groupId, groupName: typeof group?.name === "string" ? group.name : null };
  } catch (err) {
    await bundleDbFail("bundle.loadSectionGroup", err, "bundle_quote_unavailable", { sectionId });
    return null;
  }
}
