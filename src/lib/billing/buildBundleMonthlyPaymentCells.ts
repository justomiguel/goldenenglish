import { referenceBundlePlan } from "@/lib/billing/bundlePlanPeriod";
import { isEmptyBundlePlan } from "@/lib/billing/isEmptyBundlePlan";
import { resolveEffectiveSectionFeePlan } from "@/lib/billing/resolveEffectiveSectionFeePlan";
import {
  effectiveAmountAfterScholarship,
  effectiveScholarshipPercentForPeriod,
  periodIndex,
} from "@/lib/billing/scholarshipPeriod";
import {
  fallbackFullMonthProration,
  type BuildStudentMonthlyPaymentsRowInput,
  type StudentMonthlyPaymentRecord,
} from "@/lib/billing/studentMonthlyPaymentsRowModel";
import type { BundleChargeState } from "@/types/bundlePricing";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { StudentMonthlyPaymentCell } from "@/types/studentMonthlyPayments";

type Status = StudentMonthlyPaymentCell["status"];

/** Status of a recorded payment that fixes the month. */
function fixedStatus(row: StudentMonthlyPaymentRecord | null): Status | null {
  if (row?.status === "approved" || row?.status === "exempt") return row.status;
  return row?.status === "pending" && row.receiptSignedUrl ? "pending" : null;
}

function bundleStatus(state: BundleChargeState, row: StudentMonthlyPaymentRecord | null, expected: number | null): Status {
  const fixed = fixedStatus(row);
  if (fixed === "approved" || fixed === "exempt") return fixed;
  if (state === "included") return "included";
  if (state === "needs_review") return "needs-review";
  if (expected != null && expected <= 0) return "exempt";
  return fixed ?? (row?.status === "rejected" ? "rejected" : "due");
}

function buildCell(
  input: BuildStudentMonthlyPaymentsRowInput,
  year: number,
  month: number,
  row: StudentMonthlyPaymentRecord | null,
  currency: string,
): StudentMonthlyPaymentCell {
  const found = resolveEffectiveSectionFeePlan(input.plans, year, month);
  const plan = found && !isEmptyBundlePlan(found) ? found : null;
  const base = {
    month,
    year,
    proration: null,
    recordedAmount: row?.amount ?? null,
    paymentId: row?.id ?? null,
    receiptSignedUrl: row?.receiptSignedUrl ?? null,
    paymentMethod: row?.paymentMethod ?? null,
    paidOn: row?.paidOn ?? null,
    isCurrent: month === input.todayMonth && year === input.todayYear,
  };
  const amounts = (expected: number | null, original: number | null) => ({
    expectedAmount: expected,
    originalExpectedAmount: original,
    fullMonthExpectedAmount: expected,
    fullMonthOriginalExpectedAmount: original,
  });

  if (!plan?.bundleState) {
    // A payment can exist in a month without a stored charge.
    const fixed = fixedStatus(row);
    if (!fixed) return { ...base, ...amounts(null, null), status: "no-plan", scholarshipDiscountPercent: null, currency: null };
    const paid = row?.amount ?? 0;
    return { ...base, ...amounts(paid, paid), status: fixed, scholarshipDiscountPercent: null, currency, bundleState: "priced" };
  }

  const state = plan.bundleState;
  if (state !== "priced") {
    const value = state === "included" ? 0 : null;
    return {
      ...base, ...amounts(value, value), status: bundleStatus(state, row, value),
      scholarshipDiscountPercent: null, currency: plan.currency, bundleState: state,
    };
  }
  const scholarships = input.annualSettlementCoverage?.has(periodIndex(year, month)) ? [] : input.scholarship;
  const percent = effectiveScholarshipPercentForPeriod(scholarships, year, month);
  const original = fallbackFullMonthProration(plan.monthlyFee).amount;
  const expected = effectiveAmountAfterScholarship(original, year, month, scholarships);
  return {
    ...base, ...amounts(expected, original), status: bundleStatus(state, row, expected),
    scholarshipDiscountPercent: percent > 0 ? percent : null, currency: plan.currency, bundleState: state,
  };
}

/** Twelve cells of a section in the bundle cohort. Each charge is a full-month amount. */
export function buildBundleMonthlyPaymentCells(input: BuildStudentMonthlyPaymentsRowInput): StudentMonthlyPaymentCell[] {
  const year = input.viewYear ?? input.todayYear;
  const currency = input.plans[0]?.currency ?? "";
  const byMonth = new Map(input.payments.filter((p) => p.year === year).map((p) => [p.month, p]));
  return Array.from({ length: 12 }, (_, i) => buildCell(input, year, i + 1, byMonth.get(i + 1) ?? null, currency));
}

export function currentBundlePlan(input: BuildStudentMonthlyPaymentsRowInput): SectionFeePlan | null {
  const plan = referenceBundlePlan(input.plans, input.todayYear, input.todayMonth);
  return plan && !isEmptyBundlePlan(plan) ? plan : null;
}
