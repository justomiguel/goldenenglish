import type { BundleErrorCode, BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { roundBundleAmount } from "@/lib/billing/bundlePricing/bundleMoney";
import type { BundlePlan, BundlePriceGroup } from "@/types/bundlePricing";

const MAX_AMOUNT = 1_000_000_000;
const fail = (code: BundleErrorCode): BundleFailure => ({ ok: false, code });

/** Accepts a finite amount that fits `numeric(12,2)`. */
export function parseBundleAmount(raw: unknown, currency: string, allowZero = true): number | null {
  if (raw === "" || raw == null || typeof raw === "boolean") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value > MAX_AMOUNT) return null;
  const amount = roundBundleAmount(value, currency);
  return amount > 0 || (allowZero && amount === 0) ? amount : null;
}

export type BundleGroupInput = Omit<BundlePriceGroup, "id">;

export function validateBundleGroup(
  input: BundleGroupInput,
  currency: string,
): { ok: true; group: BundleGroupInput } | BundleFailure {
  const name = String(input.name ?? "").trim();
  if (!name || name.length > 80) return fail("bundle_group_name_required");
  if (input.role !== "program" && input.role !== "addon") return fail("bundle_request_invalid");
  if (input.unit !== "weekly_slot" && input.unit !== "section") return fail("bundle_request_invalid");
  const description = String(input.description ?? "").trim() || null;
  if (description && description.length > 200) return fail("bundle_request_invalid");

  if (!Array.isArray(input.tiers) || input.tiers.length === 0) return fail("bundle_tier_invalid");
  const seen = new Set<number>();
  const tiers: BundleGroupInput["tiers"] = [];
  for (const tier of input.tiers) {
    const units = Number(tier?.units);
    const amount = parseBundleAmount(tier?.amount, currency, false);
    if (!Number.isInteger(units) || units < 1 || units > 50 || seen.has(units) || amount == null) {
      return fail("bundle_tier_invalid");
    }
    seen.add(units);
    tiers.push({ units, amount });
  }

  let addonAmount: number | null = null;
  if (input.addonAmount != null) {
    addonAmount = parseBundleAmount(input.addonAmount, currency);
    if (input.role !== "addon" || addonAmount == null) return fail("bundle_group_addon_invalid");
  }
  return {
    ok: true,
    group: {
      name,
      description,
      role: input.role,
      unit: input.unit,
      tiers: tiers.sort((a, b) => a.units - b.units),
      addonAmount,
      reviewWithOtherPrograms: input.role === "program" && input.reviewWithOtherPrograms === true,
    },
  };
}

/** Inclusions have one level. That rule also prevents cycles. */
export function validateBundleInclusions(
  plan: BundlePlan,
  sectionId: string,
  includedIds: string[],
): { ok: true; includedIds: string[] } | BundleFailure {
  const byId = new Map(plan.sections.map((s) => [s.id, s]));
  const ids = [...new Set(includedIds)];
  if (!byId.has(sectionId) || ids.some((id) => !byId.has(id))) return fail("bundle_cohort_mix");
  if (ids.length === 0) return { ok: true, includedIds: ids };
  const nested =
    ids.includes(sectionId) ||
    ids.some((id) => byId.get(id)!.includedSectionIds.length > 0) ||
    plan.sections.some((s) => s.includedSectionIds.includes(sectionId));
  return nested ? fail("bundle_inclusion_cycle") : { ok: true, includedIds: ids };
}
