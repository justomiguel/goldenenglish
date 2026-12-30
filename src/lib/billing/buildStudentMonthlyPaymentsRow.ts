import type { StudentMonthlyPaymentSectionRow } from "@/types/studentMonthlyPayments";
import {
  type StudentMonthlyPaymentRecord,
  type BuildStudentMonthlyPaymentsRowInput,
} from "@/lib/billing/studentMonthlyPaymentsRowModel";
import { sectionIsClassPackBilled } from "@/lib/billing/sectionBillingMode";
import {
  buildStudentMonthlyPaymentCells,
  resolveCurrentSectionPlan,
} from "@/lib/billing/buildStudentMonthlyPaymentCells";

export type { StudentMonthlyPaymentRecord, BuildStudentMonthlyPaymentsRowInput };

/**
 * Pure: build the 12-month row for a student in a given section, computing
 * the cell status, expected amount (after proration + scholarship) and
 * current-month flag.
 *
 * Cell statuses:
 *   approved/rejected/exempt: derived from the existing payment row.
 *   pending:    a payment row exists with status pending and a receipt was uploaded.
 *   due:        the month has at least one available class for the student and
 *               there is an effective plan; no payment row yet (or pending
 *               without receipt).
 *   included:   a bundle charge marks the class as included in the combined price.
 *   needs-review: a bundle charge waits for a confirmed price.
 *   out-of-period: the month is outside the section's active window or the
 *               student wasn't enrolled yet (no class was available for them).
 *   no-plan:    the section has no plan effective for this month at all.
 */
export function buildStudentMonthlyPaymentsRow(
  input: BuildStudentMonthlyPaymentsRowInput,
): StudentMonthlyPaymentSectionRow {
  // A class-pack section has no monthly fee at all, so its fee plans are ignored rather than resolved:
  // switching a section to packs does not delete the old `section_fee_plans` rows, and honouring them here
  // would keep showing months as `due` with an amount nobody can legitimately be charged.
  const billsMonthlyFee = !sectionIsClassPackBilled(input.sectionBillingMode);
  const cells = buildStudentMonthlyPaymentCells(input, billsMonthlyFee);
  const currentPlan = resolveCurrentSectionPlan(input, billsMonthlyFee);
  const enrollmentFeeAmount = Number.isFinite(input.sectionEnrollmentFeeAmount)
    ? Math.max(0, input.sectionEnrollmentFeeAmount)
    : 0;
  const sectionEnrollmentFeeExempt = input.sectionEnrollmentFeeExempt ?? false;
  return {
    sectionId: input.sectionId,
    sectionName: input.sectionName,
    cohortName: input.cohortName,
    hasActivePlan: currentPlan != null || cells.some((cell) => cell.bundleState != null),
    enrollmentFeeAmount,
    enrollmentFeeExempt: sectionEnrollmentFeeExempt,
    enrollmentFeeExemptReason: sectionEnrollmentFeeExempt
      ? (input.sectionEnrollmentFeeExemptReason ?? null)
      : null,
    enrollmentFeeCurrency:
      enrollmentFeeAmount > 0 ? currentPlan?.currency ?? cells.find((c) => c.bundleState)?.currency ?? null : null,
    cells,
    currentPlan,
    enrollmentId: input.enrollmentId ?? null,
    enrollmentFeeReceiptStatus: input.enrollmentFeeReceiptStatus ?? null,
    enrollmentFeeReceiptSignedUrl: input.enrollmentFeeReceiptSignedUrl ?? null,
    lastEnrollmentPaidAt: input.lastEnrollmentPaidAt ?? null,
    enrollmentFeePaidMethod: input.enrollmentFeePaidMethod ?? null,
    enrollmentFeePaidOn: input.enrollmentFeePaidOn ?? null,
    allowAdvanceMonthlyPayment: input.allowAdvanceMonthlyPayment ?? false,
  };
}
