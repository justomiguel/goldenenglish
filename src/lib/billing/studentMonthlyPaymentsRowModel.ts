import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { SectionScheduleSlot } from "@/types/academics";
import type {
  EnrollmentFeeReceiptStatus,
} from "@/types/studentMonthlyPayments";
import type { ScholarshipRows } from "@/lib/billing/scholarshipPeriod";
import type { MonthlyFeeChargeMode } from "@/lib/billing/monthlyFeeChargeMode";

/** `periodIndex(year, month)` values for months whose % scholarship is replaced by an annual settlement. */
export type AnnualSettlementCoverageIndexSet = ReadonlySet<number>;

export interface StudentMonthlyPaymentRecord {
  id: string;
  /** Optional: when present, the row belongs to that specific section. */
  sectionId: string | null;
  month: number;
  year: number;
  amount: number | null;
  status: "pending" | "approved" | "rejected" | "exempt";
  receiptSignedUrl: string | null;
  paymentMethod?: string | null;
  paidOn?: string | null;
}

export interface BuildStudentMonthlyPaymentsRowInput {
  sectionId: string;
  sectionName: string;
  cohortName: string;
  /** All known plans for this section (any number of vigencias). */
  plans: SectionFeePlan[];
  /** All known payment rows for this student in the calendar year. */
  payments: StudentMonthlyPaymentRecord[];
  scholarship: ScholarshipRows;
  todayYear: number;
  todayMonth: number;
  /** Year of the cells when it differs from `todayYear`. No cell is then the current month. */
  viewYear?: number;
  /** ISO date (YYYY-MM-DD). Inicio operativo de la sección. */
  sectionStartsOn: string;
  /** ISO date (YYYY-MM-DD). Fin operativo de la sección. */
  sectionEndsOn: string;
  /** ISO timestamp/date. Cuándo el alumno se enroló a esta sección. */
  studentEnrolledAt: string | null;
  /** Slots semanales que dicta la sección. */
  scheduleSlots: readonly SectionScheduleSlot[];
  /**
   * Monto de matrícula que cobra la sección (>= 0). 0 = la sección no cobra
   * matrícula. La moneda se reusa de la `currency` del plan vigente.
   */
  sectionEnrollmentFeeAmount: number;
  sectionEnrollmentFeeExempt?: boolean;
  sectionEnrollmentFeeExemptReason?: string | null;
  /**
   * Student-facing strips use the operational calendar for proration. Admin
   * collection matrices can use the fee-plan year as the billing contract.
   */
  billingScope?: "operational-window" | "plan-year";
  enrollmentId?: string | null;
  enrollmentFeeReceiptStatus?: EnrollmentFeeReceiptStatus | null;
  enrollmentFeeReceiptSignedUrl?: string | null;
  /** When staff recorded payment outside the receipt-review flow. */
  lastEnrollmentPaidAt?: string | null;
  enrollmentFeePaidMethod?: string | null;
  enrollmentFeePaidOn?: string | null;
  /** Months (period index) covered by an annual settlement — scholarship % is not applied in the matrix. */
  annualSettlementCoverage?: AnnualSettlementCoverageIndexSet | null;
  /**
   * Section setting: student/parent dues for `operational-window` rows only.
   */
  monthlyFeeChargeMode?: MonthlyFeeChargeMode;
  allowAdvanceMonthlyPayment?: boolean;
  /**
   * `academic_sections.billing_mode`. Raw on purpose: callers pass the DB value straight through and the
   * strict parser decides. `class_pack` means no month of this section is charged as a monthly fee, even if
   * stale `section_fee_plans` rows survive from when the section was billed monthly.
   * Absent or unrecognised = monthly fee, so no section silently stops being charged.
   */
  sectionBillingMode?: string | null;
  /** Live cohort default used when no section plan is in effect for a month. */
  cohortDefaultMonthlyFee?: number | null;
}

export function parseUtcDate(iso: string | null): Date | null {
  if (!iso) return null;
  const trimmed = iso.length >= 10 ? iso.slice(0, 10) : iso;
  const [y, m, d] = trimmed.split("-").map((n) => Number(n));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

export function fallbackFullMonthProration(monthlyFee: number) {
  return {
    code: "ok" as const,
    amount: Math.round((monthlyFee + Number.EPSILON) * 100) / 100,
    numerator: 1,
    denominator: 1,
    full: true,
  };
}
