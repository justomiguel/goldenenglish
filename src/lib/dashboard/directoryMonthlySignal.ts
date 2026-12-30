import { parseSectionScheduleSlots } from "@/lib/academics/sectionScheduleSlots";
import { buildStudentMonthlyPaymentsRow } from "@/lib/billing/buildStudentMonthlyPaymentsRow";
import { parseMonthlyFeeChargeMode } from "@/lib/billing/monthlyFeeChargeMode";
import {
  parseOptionalFeeAmount,
  resolveEffectiveEnrollmentFeeAmount,
} from "@/lib/billing/resolveCohortFeeDefaults";
import type { ScholarshipRow } from "@/lib/billing/scholarshipPeriod";
import type { StudentMonthlyPaymentRecord } from "@/lib/billing/studentMonthlyPaymentsRowModel";
import { monthlyAppliesFromPaymentCells } from "@/lib/dashboard/directoryBillingStatus";
import { studentMonthlyPaymentsViewHasOverdueBalance } from "@/lib/parent/parentPaymentOverdueSignals";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { EnrollmentRow } from "@/lib/billing/loadStudentMonthlyPaymentsViewSupport";
import type { StudentMonthlyPaymentsView } from "@/types/studentMonthlyPayments";

export type DirectoryFlagEnrollmentRow = EnrollmentRow & { student_id: string };

export type DirectoryFlagPaymentRow = {
  id: string;
  student_id: string;
  section_id: string | null;
  month: number;
  year: number;
  amount: number | string | null;
  status: StudentMonthlyPaymentRecord["status"];
};

function enrollmentFeeAmount(row: DirectoryFlagEnrollmentRow): number {
  const raw = row.academic_sections;
  const sec = Array.isArray(raw) ? raw[0] : raw;
  const cohort = sec
    ? Array.isArray(sec.academic_cohorts)
      ? sec.academic_cohorts[0]
      : sec.academic_cohorts
    : null;
  return resolveEffectiveEnrollmentFeeAmount(
    parseOptionalFeeAmount(sec?.enrollment_fee_amount),
    parseOptionalFeeAmount(cohort?.default_enrollment_fee_amount),
  );
}

export function directoryEnrollmentFeeAmount(row: DirectoryFlagEnrollmentRow): number {
  return enrollmentFeeAmount(row);
}

export function monthlySignalForStudent(
  studentId: string,
  enrollments: DirectoryFlagEnrollmentRow[],
  plansBySection: Map<string, SectionFeePlan[]>,
  payments: DirectoryFlagPaymentRow[],
  scholarshipsByEnrollment: Map<string, ScholarshipRow[]>,
  billingModes: Map<string, string | null>,
  todayYear: number,
  todayMonth: number,
  charges: BundleChargeIndex,
): { applies: boolean; overdue: boolean } {
  try {
    const rows = enrollments.map((row) => {
      const raw = row.academic_sections;
      const sec = Array.isArray(raw) ? raw[0] : raw;
      const cohort = sec
        ? Array.isArray(sec.academic_cohorts)
          ? sec.academic_cohorts[0]
          : sec.academic_cohorts
        : null;
      const sectionPayments = payments
        .filter((p) => p.student_id === studentId && p.section_id === row.section_id)
        .map((p) => ({
          id: p.id,
          sectionId: p.section_id,
          month: Number(p.month),
          year: Number(p.year),
          amount: p.amount == null ? null : Number(p.amount),
          status: p.status,
          receiptSignedUrl: null,
        }));
      return buildStudentMonthlyPaymentsRow({
        sectionId: row.section_id,
        sectionName: sec?.name ?? "",
        cohortName: cohort?.name ?? "",
        plans: charges.plansFor(studentId, row.section_id, plansBySection.get(row.section_id) ?? []),
        payments: sectionPayments,
        scholarship: scholarshipsByEnrollment.get(row.id) ?? [],
        todayYear,
        todayMonth,
        sectionStartsOn: sec?.starts_on ?? "",
        sectionEndsOn: sec?.ends_on ?? "",
        studentEnrolledAt: row.created_at ?? null,
        scheduleSlots: parseSectionScheduleSlots(sec?.schedule_slots ?? []),
        sectionEnrollmentFeeAmount: enrollmentFeeAmount(row),
        sectionEnrollmentFeeExempt: Boolean(row.enrollment_fee_exempt),
        monthlyFeeChargeMode: parseMonthlyFeeChargeMode(sec?.monthly_fee_charge_mode),
        allowAdvanceMonthlyPayment: sec?.allow_advance_monthly_payment === true,
        sectionBillingMode: billingModes.get(row.section_id) ?? null,
        cohortDefaultMonthlyFee: parseOptionalFeeAmount(cohort?.default_monthly_fee),
      });
    });
    const view: StudentMonthlyPaymentsView = { todayYear, todayMonth, rows };
    return {
      applies: monthlyAppliesFromPaymentCells(rows.flatMap((row) => row.cells)),
      overdue: studentMonthlyPaymentsViewHasOverdueBalance(view),
    };
  } catch {
    return { applies: false, overdue: false };
  }
}
