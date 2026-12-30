import type { SupabaseClient } from "@supabase/supabase-js";
import { bundleMonthOf, compareBundleMonths } from "@/lib/billing/bundlePricing/bundleMonths";
import {
  BUNDLE_GROUP_COLUMNS,
  mapBundleGroup,
  mapBundleSection,
  type BundleRow,
} from "@/lib/billing/bundlePricing/bundleRows";
import {
  BundleDbFailure,
  bundleRows,
  bundleToday,
  type BundleDbError,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { parseOptionalFeeAmount } from "@/lib/billing/resolveCohortFeeDefaults";
import { resolveEffectiveSectionFeePlan } from "@/lib/billing/resolveEffectiveSectionFeePlan";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import type { BundlePlan } from "@/types/bundlePricing";
import { mapSectionFeePlanRow, type SectionFeePlanRowDb } from "@/types/sectionFeePlan";

export type BundlePlanRef = { id: string; cohortId: string; isActive: boolean };

const MISSING_TABLE = new Set(["42P01", "PGRST205"]);
// One cohort holds far fewer sections than this page.
const CATALOG_LIMIT = 1000;

export type BundlePlanLookup =
  | { kind: "none" }
  | { kind: "found"; ref: BundlePlanRef }
  | { kind: "error"; error: BundleDbError };

/** Finds the single plan of this database. A missing table means no plan. */
export async function findBundlePlanRef(admin: SupabaseClient): Promise<BundlePlanLookup> {
  try {
    const { data, error } = await admin
      .from("cohort_bundle_price_plans")
      .select("id, cohort_id, is_active")
      .limit(1);
    if (error) {
      return MISSING_TABLE.has(error.code ?? "") ? { kind: "none" } : { kind: "error", error };
    }
    const row = Array.isArray(data) ? (data[0] as BundleRow | undefined) : undefined;
    if (typeof row?.id !== "string" || typeof row.cohort_id !== "string" || typeof row.is_active !== "boolean") {
      return { kind: "none" };
    }
    return { kind: "found", ref: { id: row.id, cohortId: row.cohort_id, isActive: row.is_active } };
  } catch (err) {
    return { kind: "error", error: { message: err instanceof Error ? err.message : String(err) } };
  }
}

/** Tolerant lookup for shared screens. */
export async function loadBundlePlanRef(admin: SupabaseClient): Promise<BundlePlanRef | null> {
  const found = await findBundlePlanRef(admin);
  if (found.kind === "error" && found.error.code) {
    await logSupabaseClientError("bundle.findPlan", found.error, { code: "bundle_quote_unavailable" });
  }
  return found.kind === "found" ? found.ref : null;
}

/** Loads the full plan. Throws `BundleDbFailure` when a read fails. */
export async function loadBundlePlan(admin: SupabaseClient, today = bundleToday()): Promise<BundlePlan | null> {
  const found = await findBundlePlanRef(admin);
  if (found.kind === "error") throw new BundleDbFailure(found.error);
  if (found.kind === "none") return null;
  const { id, cohortId } = found.ref;

  const [plans, groups, links, inclusions, sections, cohorts] = await Promise.all([
    bundleRows(
      admin
        .from("cohort_bundle_price_plans")
        .select("id, cohort_id, currency, is_active, drop_in_amount, allow_discount_request")
        .eq("id", id),
    ),
    bundleRows(
      admin.from("cohort_bundle_price_groups").select(BUNDLE_GROUP_COLUMNS).eq("plan_id", id)
        .order("position").order("created_at").limit(CATALOG_LIMIT),
    ),
    bundleRows(
      admin.from("cohort_bundle_price_sections").select("section_id, group_id, drop_in_enabled")
        .eq("plan_id", id).limit(CATALOG_LIMIT),
    ),
    bundleRows(
      admin.from("cohort_bundle_included_sections").select("section_id, included_section_id")
        .eq("plan_id", id).limit(CATALOG_LIMIT),
    ),
    bundleRows(
      admin.from("academic_sections").select("id, name, schedule_slots, starts_on, ends_on, archived_at")
        .eq("cohort_id", cohortId).order("name").limit(CATALOG_LIMIT),
    ),
    bundleRows(admin.from("academic_cohorts").select("default_monthly_fee").eq("id", cohortId)),
  ]);
  const plan = plans[0];
  if (!plan) return null;

  const linkById = new Map(links.map((l) => [String(l.section_id), l]));
  const ungrouped = sections.filter((s) => !linkById.get(String(s.id))?.group_id).map((s) => String(s.id));
  const feeRows = ungrouped.length
    ? await bundleRows(
        admin.from("section_fee_plans")
          .select("id, section_id, effective_from_year, effective_from_month, monthly_fee, currency, archived_at")
          .in("section_id", ungrouped).is("archived_at", null).limit(CATALOG_LIMIT),
      )
    : [];
  const fees = (feeRows as unknown as SectionFeePlanRowDb[]).map(mapSectionFeePlanRow);
  const cohortFee = parseOptionalFeeAmount(cohorts[0]?.default_monthly_fee) ?? 0;
  const now = bundleMonthOf(today)!;

  return {
    id,
    cohortId,
    currency: String(plan.currency),
    isActive: plan.is_active === true,
    dropInAmount: plan.drop_in_amount == null ? null : Number(plan.drop_in_amount),
    allowDiscountRequest: plan.allow_discount_request === true,
    groups: groups.map(mapBundleGroup),
    sections: sections.map((row) => {
      const sectionId = String(row.id);
      const start = bundleMonthOf(String(row.starts_on)) ?? now;
      const at = compareBundleMonths(start, now) > 0 ? start : now;
      const own = resolveEffectiveSectionFeePlan(
        fees.filter((f) => f.sectionId === sectionId),
        at.year,
        at.month,
      );
      const included = inclusions
        .filter((i) => i.section_id === sectionId)
        .map((i) => String(i.included_section_id));
      return mapBundleSection(row, linkById.get(sectionId), included, own?.monthlyFee ?? cohortFee);
    }),
  };
}
