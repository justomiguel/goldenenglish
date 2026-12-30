import { describe, expect, it } from "vitest";
import { adminStudentBillingDefaultYear } from "@/lib/billing/adminStudentBillingDefaultYear";
import type { AdminStudentBillingSectionBenefit } from "@/types/adminStudentBilling";

// REGRESSION CHECK: a billing tab whose bundle charges start next year opens that year.

function benefit(
  partial: Partial<AdminStudentBillingSectionBenefit>,
): AdminStudentBillingSectionBenefit {
  return {
    enrollmentId: "e",
    sectionId: "s",
    sectionName: "A",
    sectionEnrollmentFeeAmount: 0,
    sectionMonthlyFeeAmount: 30000,
    sectionMonthlyFeeCurrency: "CLP",
    sectionStartsOn: "2027-01-04",
    sectionEndsOn: "2027-02-26",
    enrollmentCreatedAt: null,
    enrollmentFeeExempt: true,
    enrollmentExemptReason: null,
    lastEnrollmentPaidAt: null,
    scholarships: [],
    enrollmentFeeReceiptSignedUrl: null,
    enrollmentFeeReceiptStatus: null,
    feePlans: [],
    scheduleSlots: [],
    cohortName: "",
    annualSettlements: [],
    ...partial,
  };
}

const laterCharge = {
  id: "bundle:stu:s:2027-1",
  sectionId: "s",
  effectiveFromYear: 2027,
  effectiveFromMonth: 1,
  monthlyFee: 30000,
  currency: "CLP",
  archivedAt: null,
  bundleState: "priced" as const,
};

describe("adminStudentBillingDefaultYear", () => {
  it("opens the later year when every visible bundle section starts later", () => {
    expect(
      adminStudentBillingDefaultYear(
        [benefit({ bundleCovered: true, feePlans: [laterCharge] })],
        2026,
      ),
    ).toBe(2027);
  });

  it("keeps the current year when a visible bundle section already has a charge this year", () => {
    expect(
      adminStudentBillingDefaultYear(
        [
          benefit({
            bundleCovered: true,
            feePlans: [
              { ...laterCharge, id: "bundle:stu:s:2026-12", effectiveFromYear: 2026, effectiveFromMonth: 12 },
              laterCharge,
            ],
          }),
        ],
        2026,
      ),
    ).toBe(2026);
  });

  it("keeps the current year outside the bundle cohort", () => {
    expect(adminStudentBillingDefaultYear([benefit({ bundleCovered: false })], 2026)).toBe(2026);
  });
});
