import { roundBundleAmount, splitBundleAmount, sumBundleAmounts } from "@/lib/billing/bundlePricing/bundleMoney";
import {
  bundleMonthKey,
  bundleMonthOf,
  compareBundleMonths,
  listBundleMonths,
} from "@/lib/billing/bundlePricing/bundleMonths";
import { evaluateBundlePrice } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import type {
  BundleAgreement,
  BundleEvaluation,
  BundleLine,
  BundleMonthCharge,
  BundlePlan,
  BundleYearMonth,
} from "@/types/bundlePricing";

export function bundleSectionKey(sectionIds: string[]): string {
  return [...new Set(sectionIds)].sort().join(",");
}

export function applyBundleAgreement(evaluation: BundleEvaluation, total: number): BundleEvaluation {
  let targets = evaluation.lines.filter((l) => l.state !== "included");
  if (targets.length === 0) targets = evaluation.lines;
  const shares = splitBundleAmount(
    total,
    targets.map((l) => l.amount),
    evaluation.currency,
  );
  const byId = new Map(targets.map((l, i) => [l.sectionId, shares[i]]));
  return {
    ...evaluation,
    status: "priced",
    total,
    lines: evaluation.lines.map((l) =>
      byId.has(l.sectionId) ? { ...l, amount: byId.get(l.sectionId) ?? 0, state: "priced" } : l,
    ),
  };
}

export function priceBundleSet(
  plan: BundlePlan,
  sectionIds: string[],
  agreements: BundleAgreement[],
  discountRequested = false,
): BundleEvaluation & { agreed: boolean } {
  const evaluation = evaluateBundlePrice({ plan, sectionIds, discountRequested });
  const key = bundleSectionKey(evaluation.lines.map((l) => l.sectionId));
  const agreement = agreements.find((a) => a.sectionKey === key);
  if (!agreement) return { ...evaluation, agreed: false };
  const weights = discountRequested ? evaluateBundlePrice({ plan, sectionIds }) : evaluation;
  return { ...applyBundleAgreement({ ...weights, reasons: evaluation.reasons }, agreement.total), agreed: true };
}

export type BundleEnrollment = { sectionId: string; enrolledOn: string };

/** An approved or pending payment of this student in the cohort. */
export type BundleFixedPayment = BundleYearMonth & { sectionId: string; amount: number };

/**
 * Keeps paid lines fixed. New lines in that month share the difference.
 * The result is never below zero.
 */
export function applyFixedBundleLines(
  lines: BundleLine[],
  total: number,
  fixed: Map<string, number>,
  currency: string,
): BundleLine[] {
  if (fixed.size === 0) return lines;
  const paid = sumBundleAmounts([...fixed.values()], currency);
  const due = Math.max(0, roundBundleAmount(total - paid, currency));
  const open = lines.filter((l) => l.state === "priced" && !fixed.has(l.sectionId));
  const shares = splitBundleAmount(due, open.map((l) => l.amount), currency);
  const byId = new Map(open.map((l, i) => [l.sectionId, shares[i]]));
  return lines.map((l) => {
    const kept = fixed.get(l.sectionId);
    if (kept != null) return { ...l, amount: kept, state: "priced" };
    return byId.has(l.sectionId) ? { ...l, amount: byId.get(l.sectionId) ?? 0 } : l;
  });
}

export type BundleMonthSet = { month: BundleYearMonth; sectionIds: string[] };

/** Sections that each month prices together. */
export function listBundleMonthSets(
  plan: BundlePlan,
  enrollments: BundleEnrollment[],
  from?: BundleYearMonth,
): BundleMonthSet[] {
  const byId = new Map(plan.sections.map((s) => [s.id, s]));
  const months = new Map<string, BundleMonthSet>();
  for (const e of enrollments) {
    const section = byId.get(e.sectionId);
    if (!section) continue;
    const start = bundleMonthOf(e.enrolledOn);
    for (const month of listBundleMonths(section.startsOn, section.endsOn)) {
      if (start && compareBundleMonths(month, start) < 0) continue;
      if (from && compareBundleMonths(month, from) < 0) continue;
      const key = bundleMonthKey(month);
      const set = months.get(key) ?? { month, sectionIds: [] };
      set.sectionIds.push(section.id);
      months.set(key, set);
    }
  }
  return [...months.values()].sort((a, b) => compareBundleMonths(a.month, b.month));
}

export function buildStudentBundleCharges(input: {
  plan: BundlePlan;
  studentId: string;
  enrollments: BundleEnrollment[];
  agreements: BundleAgreement[];
  fixed?: BundleFixedPayment[];
  /** Months before this one stay as stored. */
  from?: BundleYearMonth;
}): BundleMonthCharge[] {
  const { plan } = input;
  const charges: BundleMonthCharge[] = [];
  for (const { month, sectionIds } of listBundleMonthSets(plan, input.enrollments, input.from)) {
    const key = bundleMonthKey(month);
    const priced = priceBundleSet(plan, sectionIds, input.agreements);
    const fixed = new Map(
      (input.fixed ?? []).filter((p) => bundleMonthKey(p) === key).map((p) => [p.sectionId, p.amount]),
    );
    for (const line of applyFixedBundleLines(priced.lines, priced.total, fixed, plan.currency)) {
      charges.push({
        ...month,
        studentId: input.studentId,
        sectionId: line.sectionId,
        amount: line.amount,
        state: line.state,
        currency: plan.currency,
      });
    }
  }
  return charges;
}
