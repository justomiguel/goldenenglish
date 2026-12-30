import { referenceBundlePlan } from "@/lib/billing/bundlePlanPeriod";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { taggedSectionMonthlyFee } from "@/lib/billing/taggedSectionMonthlyFee";

// REGRESSION CHECK: a bundle section reference uses the plan currency and the common charge.

export type BundleSectionReferenceFee = {
  amount: number | null;
  currency: string | null;
};

function pickMostCommonHighest(amounts: number[]): number | null {
  if (amounts.length === 0) return null;
  const counts = new Map<number, number>();
  for (const amount of amounts) counts.set(amount, (counts.get(amount) ?? 0) + 1);
  let best = amounts[0]!;
  let bestCount = 0;
  for (const [amount, count] of counts) {
    if (count > bestCount || (count === bestCount && amount > best)) {
      best = amount;
      bestCount = count;
    }
  }
  return best;
}

/** Section reference for a bundle cohort. Null when the section is not covered. */
export function bundleSectionReferenceFee(input: {
  charges: BundleChargeIndex;
  sectionId: string;
  year: number;
  month: number;
  studentIds: string[];
}): BundleSectionReferenceFee | null {
  if (!input.charges.covers(input.sectionId)) return null;
  const sectionCharges = input.charges.charges.filter((charge) => charge.sectionId === input.sectionId);
  const priced = sectionCharges.filter((charge) => charge.year === input.year && charge.state === "priced");
  const currency =
    priced[0]?.currency ??
    sectionCharges[0]?.currency ??
    input.charges.plansFor(input.studentIds[0] ?? "", input.sectionId, [])[0]?.currency ??
    null;
  if (priced.length > 0) {
    return { amount: pickMostCommonHighest(priced.map((charge) => charge.amount)), currency };
  }
  const amounts: number[] = [];
  for (const studentId of input.studentIds) {
    const tagged = taggedSectionMonthlyFee(
      referenceBundlePlan(input.charges.plansFor(studentId, input.sectionId, []), input.year, input.month),
    );
    if (tagged.amount != null) amounts.push(tagged.amount);
  }
  return { amount: pickMostCommonHighest(amounts), currency };
}
