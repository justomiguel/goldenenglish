import { describe, expect, it } from "vitest";
import { mapAdminStudentBillingSectionBenefits } from "@/lib/dashboard/mapAdminStudentBillingSectionBenefits";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { EnrollmentBenefitRow } from "@/lib/dashboard/loadAdminStudentBillingTabDataMappers";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a covered section shows the bundle amount and bundleCovered true.

const fallback: SectionFeePlan = {
  id: "plan-1",
  sectionId: "sec-1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 90000,
  currency: "CLP",
  archivedAt: null,
};

const row: EnrollmentBenefitRow & {
  receiptSignedUrl: string | null;
  receiptStatus: "pending" | "approved" | "rejected" | null;
} = {
  id: "enr-1",
  section_id: "sec-1",
  created_at: "2026-01-01",
  status: "active",
  enrollment_fee_exempt: true,
  enrollment_exempt_reason: null,
  last_enrollment_paid_at: null,
  academic_sections: {
    name: "A",
    enrollment_fee_amount: 0,
    starts_on: "2026-01-01",
    ends_on: "2026-12-31",
    schedule_slots: [],
    academic_cohorts: { id: "c1", name: "C", default_monthly_fee: 50000 },
  },
  receiptSignedUrl: null,
  receiptStatus: null,
};

describe("mapAdminStudentBillingSectionBenefits", () => {
  it("uses the tagged bundle amount and marks the section covered", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2026,
        month: 8,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const benefits = mapAdminStudentBillingSectionBenefits({
      rows: [row],
      plansBySectionId: new Map([["sec-1", [fallback]]]),
      billingModeBySectionId: new Map([["sec-1", "section_monthly_fee"]]),
      scholarshipsByEnrollment: new Map(),
      settlementsByEnrollment: new Map(),
      charges,
      studentId: "stu",
      refYear: 2026,
      refMonth: 8,
    });
    expect(benefits[0]?.sectionMonthlyFeeAmount).toBe(30000);
    expect(benefits[0]?.bundleCovered).toBe(true);
  });

  it("uses the first later charge when the reference month is before the cohort starts", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const benefits = mapAdminStudentBillingSectionBenefits({
      rows: [row],
      plansBySectionId: new Map([["sec-1", [fallback]]]),
      billingModeBySectionId: new Map([["sec-1", "section_monthly_fee"]]),
      scholarshipsByEnrollment: new Map(),
      settlementsByEnrollment: new Map(),
      charges,
      studentId: "stu",
      refYear: 2026,
      refMonth: 12,
    });
    expect(benefits[0]?.sectionMonthlyFeeAmount).toBe(30000);
    expect(benefits[0]?.sectionMonthlyFeeCurrency).toBe("CLP");
    expect(benefits[0]?.bundleCovered).toBe(true);
  });

  it("keeps the section fee plan when the section is not covered", () => {
    const benefits = mapAdminStudentBillingSectionBenefits({
      rows: [row],
      plansBySectionId: new Map([["sec-1", [fallback]]]),
      billingModeBySectionId: new Map([["sec-1", "section_monthly_fee"]]),
      scholarshipsByEnrollment: new Map(),
      settlementsByEnrollment: new Map(),
      charges: indexBundleCharges(["other"], "CLP", []),
      studentId: "stu",
      refYear: 2026,
      refMonth: 8,
    });
    expect(benefits[0]?.sectionMonthlyFeeAmount).toBe(90000);
    expect(benefits[0]?.bundleCovered).toBe(false);
  });
});
