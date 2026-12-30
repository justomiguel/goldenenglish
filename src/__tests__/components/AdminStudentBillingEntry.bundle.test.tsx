import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminStudentBillingEntry } from "@/components/dashboard/AdminStudentBillingEntry";
import { dictEn } from "@/test/dictEn";
import type { AdminStudentBillingSectionBenefit } from "@/types/adminStudentBilling";

// REGRESSION CHECK: the billing entry opens the later year of a future bundle cohort.

vi.mock("next/navigation", () => ({
  usePathname: () => "/es",
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/molecules/SurfaceMountGate", () => ({
  SurfaceMountGate: ({ desktop }: { desktop: React.ReactNode }) => desktop,
}));

const benefit: AdminStudentBillingSectionBenefit = {
  enrollmentId: "enr-1",
  sectionId: "sec-1",
  sectionName: "Ballet",
  sectionEnrollmentFeeAmount: 0,
  sectionMonthlyFeeAmount: 30000,
  sectionMonthlyFeeCurrency: "CLP",
  sectionStartsOn: "2027-01-04",
  sectionEndsOn: "2027-02-26",
  enrollmentCreatedAt: "2026-12-01T00:00:00Z",
  enrollmentFeeExempt: true,
  enrollmentExemptReason: null,
  lastEnrollmentPaidAt: null,
  scholarships: [],
  enrollmentFeeReceiptSignedUrl: null,
  enrollmentFeeReceiptStatus: null,
  feePlans: [
    {
      id: "bundle:stu:sec-1:2027-1",
      sectionId: "sec-1",
      effectiveFromYear: 2027,
      effectiveFromMonth: 1,
      monthlyFee: 30000,
      currency: "CLP",
      archivedAt: null,
      bundleState: "priced",
    },
  ],
  scheduleSlots: [],
  cohortName: "2027",
  annualSettlements: [],
  bundleCovered: true,
};

describe("AdminStudentBillingEntry bundle year", () => {
  it("opens 2027 when the visible bundle charges start that year", () => {
    render(
      <AdminStudentBillingEntry
        locale="en"
        studentId="stu"
        studentName="Ana"
        payments={[
          {
            id: "pay-1",
            month: 1,
            year: 2027,
            amount: 30000,
            status: "approved",
            section_id: "sec-1",
            admin_notes: null,
            updated_at: "2027-01-10T00:00:00Z",
            receiptSignedUrl: null,
          },
        ]}
        scholarships={[]}
        sectionBenefits={[benefit]}
        labels={dictEn.admin.billing}
        usersLabels={dictEn.admin.users}
        enrollmentFeeExempt
        enrollmentExemptReason={null}
        lastEnrollmentPaidAt={null}
        defaultYear={2026}
      />,
    );
    expect(screen.getByLabelText(dictEn.admin.billing.periodYear)).toHaveValue(2027);
  });
});
