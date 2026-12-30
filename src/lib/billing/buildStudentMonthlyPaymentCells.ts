import type { StudentMonthlyPaymentCell } from "@/types/studentMonthlyPayments";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import {
  effectiveAmountAfterScholarship,
  effectiveScholarshipPercentForPeriod,
  periodIndex,
} from "@/lib/billing/scholarshipPeriod";
import { resolveEffectiveSectionFeePlan } from "@/lib/billing/resolveEffectiveSectionFeePlan";
import {
  countSectionMonthlyClasses,
  intersectDateRange,
  monthBounds,
} from "@/lib/billing/countSectionMonthlyClasses";
import { prorateMonthlyFee } from "@/lib/billing/prorateMonthlyFee";
import {
  parseUtcDate,
  fallbackFullMonthProration,
  type StudentMonthlyPaymentRecord,
  type BuildStudentMonthlyPaymentsRowInput,
} from "@/lib/billing/studentMonthlyPaymentsRowModel";
import { parseMonthlyFeeChargeMode } from "@/lib/billing/monthlyFeeChargeMode";
import { resolveEffectiveMonthlyFee } from "@/lib/billing/resolveCohortFeeDefaults";
import { hasBundlePlans } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { buildBundleMonthlyPaymentCells, currentBundlePlan } from "@/lib/billing/buildBundleMonthlyPaymentCells";

/** Builds the 12 month cells for one student section row. */
export function buildStudentMonthlyPaymentCells(
  input: BuildStudentMonthlyPaymentsRowInput,
  billsMonthlyFee: boolean,
): StudentMonthlyPaymentCell[] {
  const {
    plans,
    payments,
    scholarship,
    todayYear,
    todayMonth,
    sectionStartsOn,
    sectionEndsOn,
    studentEnrolledAt,
    scheduleSlots,
    billingScope = "operational-window",
    annualSettlementCoverage = null,
    monthlyFeeChargeMode: monthlyFeeChargeModeInput,
    sectionBillingMode,
    cohortDefaultMonthlyFee = null,
  } = input;
  if (billsMonthlyFee && hasBundlePlans(plans)) return buildBundleMonthlyPaymentCells(input);
  const monthlyFeeChargeMode = parseMonthlyFeeChargeMode(monthlyFeeChargeModeInput);
  const cells: StudentMonthlyPaymentCell[] = [];
  const year = todayYear;
  const paymentByMonth = new Map<number, StudentMonthlyPaymentRecord>();
  for (const p of payments) {
    if (p.year === year) paymentByMonth.set(p.month, p);
  }
  const sectionRange = (() => {
    const from = parseUtcDate(sectionStartsOn);
    const until = parseUtcDate(sectionEndsOn);
    return from && until && from.getTime() <= until.getTime() ? { from, until } : null;
  })();
  const enrolmentFrom = parseUtcDate(studentEnrolledAt);

  for (let m = 1; m <= 12; m++) {
    const sectionPlan = billsMonthlyFee ? resolveEffectiveSectionFeePlan(plans, year, m) : null;
    const monthly = resolveEffectiveMonthlyFee({
      billingMode: sectionBillingMode,
      sectionPlan: sectionPlan
        ? { monthlyFee: sectionPlan.monthlyFee, currency: sectionPlan.currency }
        : null,
      cohortDefaultMonthlyFee,
    });
    const plan =
      monthly.kind === "section" || monthly.kind === "cohort"
        ? { monthlyFee: monthly.monthlyFee, currency: monthly.currency }
        : null;
    const monthRange = monthBounds(year, m);
    const sectionInMonth = sectionRange ? intersectDateRange(sectionRange, monthRange) : null;
    const totalClasses = sectionInMonth
      ? countSectionMonthlyClasses({
          scheduleSlots,
          from: sectionInMonth.from,
          until: sectionInMonth.until,
        })
      : 0;
    const studentRange = enrolmentFrom && sectionInMonth
      ? intersectDateRange(sectionInMonth, { from: enrolmentFrom, until: monthRange.until })
      : sectionInMonth;
    const availableClasses = studentRange
      ? countSectionMonthlyClasses({
          scheduleSlots,
          from: studentRange.from,
          until: studentRange.until,
        })
      : 0;
    const prorated = plan
      ? billingScope === "plan-year"
        ? fallbackFullMonthProration(plan.monthlyFee)
        : monthlyFeeChargeMode === "full_month_fee"
          ? sectionInMonth && studentRange
            ? fallbackFullMonthProration(plan.monthlyFee)
            : ({ code: "out_of_period" as const })
          : totalClasses > 0 && availableClasses > 0
            ? prorateMonthlyFee({
                monthlyFee: plan.monthlyFee,
                totalClassesInMonth: totalClasses,
                availableClassesForStudent: availableClasses,
              })
            : sectionInMonth && studentRange
              ? fallbackFullMonthProration(plan.monthlyFee)
              : ({ code: "out_of_period" as const })
      : ({ code: "out_of_period" as const });
    const settlementCovers =
      annualSettlementCoverage?.has(periodIndex(year, m)) ?? false;
    const scholarshipForCell = settlementCovers ? [] : scholarship;
    const scholarshipDiscountPercent =
      plan ? effectiveScholarshipPercentForPeriod(scholarshipForCell, year, m) : 0;
    const scholarshipPreview =
      plan && prorated.code !== "ok" && scholarshipDiscountPercent > 0
        ? fallbackFullMonthProration(plan.monthlyFee).amount
        : null;
    const originalExpected =
      plan && prorated.code === "ok" ? prorated.amount : scholarshipPreview;
    const expected =
      originalExpected != null
        ? effectiveAmountAfterScholarship(originalExpected, year, m, scholarshipForCell)
        : null;
    const fullMonthOriginalExpected =
      plan && (prorated.code === "ok" || scholarshipPreview != null)
        ? fallbackFullMonthProration(plan.monthlyFee).amount
        : null;
    const fullMonthExpected =
      fullMonthOriginalExpected != null
        ? effectiveAmountAfterScholarship(
            fullMonthOriginalExpected,
            year,
            m,
            scholarshipForCell,
          )
        : null;
    const proration =
      plan && prorated.code === "ok"
        ? { numerator: prorated.numerator, denominator: prorated.denominator }
        : null;
    const row = paymentByMonth.get(m) ?? null;
    const isFullyCovered = expected != null && expected <= 0;
    let status: StudentMonthlyPaymentCell["status"];
    if (!plan) {
      status = "no-plan";
    } else if (row?.status === "approved") {
      status = "approved";
    } else if (row?.status === "exempt") {
      status = "exempt";
    } else if (isFullyCovered) {
      status = "exempt";
    } else if (prorated.code !== "ok") {
      status = "out-of-period";
    } else if (row?.status === "rejected") {
      status = "rejected";
    } else if (row?.status === "pending" && row.receiptSignedUrl) {
      status = "pending";
    } else {
      status = "due";
    }
    cells.push({
      month: m,
      year,
      status,
      expectedAmount: expected,
      originalExpectedAmount: originalExpected,
      scholarshipDiscountPercent:
        scholarshipDiscountPercent > 0 ? scholarshipDiscountPercent : null,
      fullMonthExpectedAmount: fullMonthExpected,
      fullMonthOriginalExpectedAmount: fullMonthOriginalExpected,
      currency: plan?.currency ?? null,
      proration,
      recordedAmount: row?.amount ?? null,
      paymentId: row?.id ?? null,
      receiptSignedUrl: row?.receiptSignedUrl ?? null,
      paymentMethod: row?.paymentMethod ?? null,
      paidOn: row?.paidOn ?? null,
      isCurrent: m === todayMonth && year === todayYear,
    });
  }
  return cells;
}

export function resolveCurrentSectionPlan(
  input: BuildStudentMonthlyPaymentsRowInput,
  billsMonthlyFee: boolean,
): SectionFeePlan | null {
  const { plans, todayYear, todayMonth, sectionBillingMode, cohortDefaultMonthlyFee = null } = input;
  if (billsMonthlyFee && hasBundlePlans(plans)) return currentBundlePlan(input);
  const currentSectionPlan = billsMonthlyFee
    ? resolveEffectiveSectionFeePlan(plans, todayYear, todayMonth)
    : null;
  const currentMonthly = resolveEffectiveMonthlyFee({
    billingMode: sectionBillingMode,
    sectionPlan: currentSectionPlan
      ? { monthlyFee: currentSectionPlan.monthlyFee, currency: currentSectionPlan.currency }
      : null,
    cohortDefaultMonthlyFee,
  });
  return currentMonthly.kind === "section" || currentMonthly.kind === "cohort"
      ? {
          ...(currentSectionPlan ?? {
            id: "cohort-default",
            sectionId: input.sectionId,
            effectiveFromYear: 2000,
            effectiveFromMonth: 1,
            archivedAt: null,
          }),
          monthlyFee: currentMonthly.monthlyFee,
          currency: currentMonthly.currency,
        }
      : null;
}
