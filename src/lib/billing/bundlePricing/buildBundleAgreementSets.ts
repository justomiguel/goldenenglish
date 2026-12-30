import {
  bundleSectionKey,
  listBundleMonthSets,
  priceBundleSet,
  type BundleEnrollment,
  type BundleFixedPayment,
} from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import { compareBundleMonths } from "@/lib/billing/bundlePricing/bundleMonths";
import type {
  BundleAgreement,
  BundleLine,
  BundleMonthCharge,
  BundlePlan,
  BundleReviewReason,
  BundleYearMonth,
} from "@/types/bundlePricing";

/** One set of classes that shares a price in one or more open months. */
export type BundleAgreementSet = {
  sectionKey: string;
  months: BundleYearMonth[];
  currency: string;
  status: "priced" | "needs_review";
  total: number;
  reasons: BundleReviewReason[];
  agreedTotal: number | null;
  /** Charges of the first month in `months`. */
  lines: BundleLine[];
};

type MonthSet = { month: BundleYearMonth; priced: ReturnType<typeof priceBundleSet> };

/** Drops fully paid months of a set when that set still has an open month. */
function openMonthSets(rows: (MonthSet & { key: string })[], fixed: BundleFixedPayment[]) {
  const isPaid = (row: MonthSet) => {
    const paid = new Set(fixed.filter((p) => compareBundleMonths(p, row.month) === 0).map((p) => p.sectionId));
    return row.priced.lines.every((l) => paid.has(l.sectionId) || l.state === "included") && paid.size > 0;
  };
  const open = new Set(rows.filter((row) => !isPaid(row)).map((row) => row.key));
  return rows.filter((row) => !open.has(row.key) || !isPaid(row));
}

/** Groups the months that an agreement can still change. */
export function buildBundleAgreementSets(input: {
  plan: BundlePlan;
  enrollments: BundleEnrollment[];
  agreements: BundleAgreement[];
  charges: BundleMonthCharge[];
  from: BundleYearMonth;
  fixed?: BundleFixedPayment[];
}): BundleAgreementSet[] {
  const { plan, agreements } = input;
  const sets = new Map<string, BundleAgreementSet>();
  const rows = listBundleMonthSets(plan, input.enrollments, input.from).map(({ month, sectionIds }) => {
    const priced = priceBundleSet(plan, sectionIds, agreements);
    return { month, priced, key: bundleSectionKey(priced.lines.map((l) => l.sectionId)) };
  });
  for (const { month, priced, key: sectionKey } of openMonthSets(rows, input.fixed ?? [])) {
    const known = sets.get(sectionKey);
    if (known) {
      known.months.push(month);
      continue;
    }
    const stored = new Map(
      input.charges.filter((c) => compareBundleMonths(c, month) === 0).map((c) => [c.sectionId, c]),
    );
    sets.set(sectionKey, {
      sectionKey,
      months: [month],
      currency: plan.currency,
      status: priced.status,
      total: priced.total,
      reasons: priced.reasons,
      agreedTotal: agreements.find((a) => a.sectionKey === sectionKey)?.total ?? null,
      lines: priced.lines.map((l) => {
        const c = stored.get(l.sectionId);
        return c ? { ...l, amount: c.amount, state: c.state } : l;
      }),
    });
  }
  return [...sets.values()];
}
