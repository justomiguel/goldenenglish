import { referenceSectionFeePlan } from "@/lib/billing/referenceSectionFeePlan";
import { sectionIsClassPackBilled } from "@/lib/billing/sectionBillingMode";
import {
  parseOptionalFeeAmount,
  resolveEffectiveMonthlyFee,
} from "@/lib/billing/resolveCohortFeeDefaults";
import { taggedSectionMonthlyFee } from "@/lib/billing/taggedSectionMonthlyFee";
import { hasBundlePlans } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type {
  AdminBillingAnnualSettlement,
  AdminBillingScholarship,
  AdminStudentBillingSectionBenefit,
} from "@/types/adminStudentBilling";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import {
  type EnrollmentBenefitRow,
  sectionEnrollmentMeta,
  sectionNameFromEnrollment,
  sectionScheduleSlotsAndCohort,
} from "@/lib/dashboard/loadAdminStudentBillingTabDataMappers";

type EnrollmentWithReceipt = EnrollmentBenefitRow & {
  receiptSignedUrl: string | null;
  receiptStatus: "pending" | "approved" | "rejected" | null;
};

export function mapAdminStudentBillingSectionBenefits(input: {
  rows: EnrollmentWithReceipt[];
  plansBySectionId: Map<string, SectionFeePlan[]>;
  billingModeBySectionId: Map<string, string | null>;
  scholarshipsByEnrollment: Map<string, AdminBillingScholarship[]>;
  settlementsByEnrollment: Map<string, AdminBillingAnnualSettlement[]>;
  charges: BundleChargeIndex;
  studentId: string;
  refYear: number;
  refMonth: number;
}): AdminStudentBillingSectionBenefit[] {
  return input.rows.map((row) => {
    const meta = sectionEnrollmentMeta(row);
    const fallback = input.plansBySectionId.get(row.section_id) ?? [];
    const plans = input.charges.plansFor(input.studentId, row.section_id, fallback);
    const billingMode = input.billingModeBySectionId.get(row.section_id) ?? null;
    const covered = input.charges.covers(row.section_id);
    const sectionPlan = sectionIsClassPackBilled(billingMode)
      ? null
      : referenceSectionFeePlan(plans, input.refYear, input.refMonth);
    const sec = Array.isArray(row.academic_sections) ? row.academic_sections[0] : row.academic_sections;
    const cohort = sec
      ? Array.isArray(sec.academic_cohorts)
        ? sec.academic_cohorts[0]
        : sec.academic_cohorts
      : null;
    const monthly = covered
      ? null
      : resolveEffectiveMonthlyFee({
          billingMode,
          sectionPlan: sectionPlan
            ? { monthlyFee: sectionPlan.monthlyFee, currency: sectionPlan.currency }
            : null,
          cohortDefaultMonthlyFee: parseOptionalFeeAmount(cohort?.default_monthly_fee),
        });
    const tagged = covered ? taggedSectionMonthlyFee(sectionPlan) : null;
    const slotsAndCohort = sectionScheduleSlotsAndCohort(row);
    return {
      enrollmentId: row.id,
      sectionId: row.section_id,
      sectionName: sectionNameFromEnrollment(row),
      ...meta,
      sectionMonthlyFeeAmount: tagged
        ? tagged.amount
        : monthly && (monthly.kind === "section" || monthly.kind === "cohort")
          ? monthly.monthlyFee
          : null,
      sectionMonthlyFeeCurrency: tagged
        ? tagged.currency
        : monthly && (monthly.kind === "section" || monthly.kind === "cohort")
          ? monthly.currency
          : null,
      enrollmentCreatedAt: row.created_at ?? null,
      enrollmentFeeExempt: Boolean(row.enrollment_fee_exempt),
      enrollmentExemptReason: row.enrollment_exempt_reason,
      lastEnrollmentPaidAt: row.last_enrollment_paid_at,
      scholarships: input.scholarshipsByEnrollment.get(row.id) ?? [],
      enrollmentFeeReceiptSignedUrl: row.receiptSignedUrl,
      enrollmentFeeReceiptStatus: row.receiptStatus,
      feePlans: hasBundlePlans(plans) ? plans : fallback,
      sectionBillingMode: billingMode,
      scheduleSlots: slotsAndCohort.scheduleSlots,
      cohortId: slotsAndCohort.cohortId,
      enrollmentStatus: row.status ?? null,
      cohortName: slotsAndCohort.cohortName,
      annualSettlements: input.settlementsByEnrollment.get(row.id) ?? [],
      bundleCovered: covered,
    };
  });
}
