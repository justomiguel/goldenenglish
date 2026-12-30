import { describe, expect, it } from "vitest";
import { buildSectionCollectionsView } from "@/lib/billing/buildSectionCollectionsView";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: collections cells use the per-student bundle charge.

const PLAN: SectionFeePlan = {
  id: "plan-1",
  sectionId: "sec-1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 90000,
  currency: "CLP",
  archivedAt: null,
};

describe("buildSectionCollectionsView bundle amount", () => {
  it("uses the tagged charge for the enrolled student", () => {
    const view = buildSectionCollectionsView({
      sectionId: "sec-1",
      sectionName: "A",
      cohortId: "c1",
      cohortName: "2026",
      todayYear: 2026,
      todayMonth: 8,
      plans: [PLAN],
      students: [
        {
          studentId: "stu",
          studentName: "Ana",
          documentLabel: null,
          scholarships: [],
          payments: [],
          enrolledAt: "2026-01-01",
        },
      ],
      sectionStartsOn: "2026-01-01",
      sectionEndsOn: "2026-12-31",
      scheduleSlots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
      sectionEnrollmentFeeAmount: 0,
      monthlyFeeChargeMode: "full_month_fee",
      bundleCharges: indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu",
          sectionId: "sec-1",
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    });
    expect(view.students[0]?.row.cells[7]?.expectedAmount).toBe(30000);
    expect(view.students[0]?.row.cells[7]?.bundleState).toBe("priced");
  });

  it("uses the bundle charge as the section reference fee", () => {
    const view = buildSectionCollectionsView({
      sectionId: "sec-1",
      sectionName: "A",
      cohortId: "c1",
      cohortName: "2027",
      todayYear: 2027,
      todayMonth: 0,
      plans: [PLAN],
      students: [
        {
          studentId: "stu",
          studentName: "Ana",
          documentLabel: null,
          scholarships: [],
          payments: [],
          enrolledAt: "2027-01-04",
        },
      ],
      sectionStartsOn: "2027-01-04",
      sectionEndsOn: "2027-02-26",
      scheduleSlots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
      sectionEnrollmentFeeAmount: 0,
      monthlyFeeChargeMode: "full_month_fee",
      bundleCharges: indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu",
          sectionId: "sec-1",
          year: 2027,
          month: 1,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    });
    expect(view.referenceMonthlyFeeAmount).toBe(30000);
    expect(view.referenceMonthlyFeeCurrency).toBe("CLP");
  });
});
