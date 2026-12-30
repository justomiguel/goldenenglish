import type { SupabaseClient } from "@supabase/supabase-js";
import type { JoinBillingDispositionPort } from "@/lib/billing/applyJoinBillingDisposition";
import { EMPTY_BUNDLE_CHARGES, type BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { compareBundleMonths } from "@/lib/billing/bundlePricing/bundleMonths";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";

/**
 * Bundle charges start in the join month.
 * Earlier months have no charge, so they get no exempt payment row.
 */
export function withBundleJoinBilling(
  port: JoinBillingDispositionPort,
  admin: SupabaseClient,
): JoinBillingDispositionPort {
  let charges: BundleChargeIndex = EMPTY_BUNDLE_CHARGES;
  const chargesOf = (sectionId: string) =>
    charges.charges.filter((c) => c.sectionId === sectionId).toSorted(compareBundleMonths);
  const isCharged = (s: { sectionId: string; year: number; month: number }) =>
    chargesOf(s.sectionId).some((c) => c.year === s.year && c.month === s.month);

  return {
    ...port,
    async loadSectionFacts(studentId, sectionIds) {
      const facts = await port.loadSectionFacts(studentId, sectionIds);
      if (facts.length === 0) return facts;
      try {
        charges = await loadBundleCharges({ studentIds: [studentId], sectionIds }, admin);
      } catch {
        // `loadBundleCharges` logs the cause. No facts means `seed_failed`.
        return [];
      }
      return facts;
    },
    async insertExempt(input) {
      if (charges.covers(input.sectionId) && !isCharged(input)) return { ok: true };
      return port.insertExempt(input);
    },
    async recordApprovedJoinMonth(input) {
      if (!charges.covers(input.sectionId) || isCharged(input)) return port.recordApprovedJoinMonth(input);
      const first = chargesOf(input.sectionId)[0];
      if (!first) return { ok: true };
      return port.recordApprovedJoinMonth({ ...input, year: first.year, month: first.month });
    },
  };
}
