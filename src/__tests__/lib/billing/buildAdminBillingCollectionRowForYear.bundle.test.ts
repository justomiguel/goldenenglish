import { describe, expect, it } from "vitest";
import { buildAdminBillingCollectionRowForYear } from "@/lib/billing/buildAdminBillingCollectionRowForYear";
import { bundleChargeToPlan } from "@/lib/billing/bundlePricing/bundleChargePlans";

// REGRESSION CHECK: the admin billing matrix uses the tagged bundle amount.

describe("buildAdminBillingCollectionRowForYear bundle amount", () => {
  it("shows the tagged charge for that month", () => {
    const row = buildAdminBillingCollectionRowForYear({
      sectionId: "sec-1",
      sectionName: "A",
      cohortName: "C",
      sectionStartsOn: "2026-01-01",
      sectionEndsOn: "2026-12-31",
      enrollmentCreatedAt: "2026-01-01",
      feePlans: [
        bundleChargeToPlan({
          studentId: "stu",
          sectionId: "sec-1",
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        }),
      ],
      scheduleSlots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
      sectionEnrollmentFeeAmount: 0,
      enrollmentFeeExempt: true,
      enrollmentExemptReason: null,
      enrollmentId: "enr-1",
      enrollmentFeeReceiptStatus: null,
      enrollmentFeeReceiptSignedUrl: null,
      lastEnrollmentPaidAt: null,
      scholarships: [],
      payments: [],
      viewYear: 2026,
      calendarTodayYear: 2026,
      calendarTodayMonth: 8,
    });
    expect(row.cells[7]?.expectedAmount).toBe(30000);
    expect(row.cells[7]?.bundleState).toBe("priced");
    expect(row.cells[6]?.status).toBe("no-plan");
  });
});
