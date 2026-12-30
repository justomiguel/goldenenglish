import { describe, expect, it } from "vitest";
import {
  buildStudentMonthlyPaymentCells,
  resolveCurrentSectionPlan,
} from "@/lib/billing/buildStudentMonthlyPaymentCells";
import { emptyBundlePlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { BuildStudentMonthlyPaymentsRowInput } from "@/lib/billing/studentMonthlyPaymentsRowModel";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { SectionScheduleSlot } from "@/types/academics";

// REGRESSION CHECK: tagged plans skip proration. emptyBundlePlan is not billable.

const tuesday: SectionScheduleSlot[] = [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }];

function tagged(over: Partial<SectionFeePlan> = {}): SectionFeePlan {
  return {
    id: "bundle:stu:sec1:2026-5",
    sectionId: "sec1",
    effectiveFromYear: 2026,
    effectiveFromMonth: 5,
    monthlyFee: 30000,
    currency: "CLP",
    archivedAt: null,
    bundleState: "priced",
    ...over,
  };
}

function input(over: Partial<BuildStudentMonthlyPaymentsRowInput> = {}): BuildStudentMonthlyPaymentsRowInput {
  return {
    sectionId: "sec1",
    sectionName: "S1",
    cohortName: "C1",
    plans: [tagged()],
    payments: [],
    scholarship: null,
    todayYear: 2026,
    todayMonth: 5,
    sectionStartsOn: "2026-03-01",
    sectionEndsOn: "2026-12-31",
    studentEnrolledAt: "2026-03-01",
    scheduleSlots: tuesday,
    sectionEnrollmentFeeAmount: 0,
    ...over,
  };
}

describe("buildStudentMonthlyPaymentCells", () => {
  it("uses the full-month tagged amount and leaves other months without a charge unbilled", () => {
    const cells = buildStudentMonthlyPaymentCells(input(), true);
    expect(cells[4]?.status).toBe("due");
    expect(cells[4]?.expectedAmount).toBe(30000);
    expect(cells[4]?.proration).toBeNull();
    expect(cells[3]?.status).toBe("no-plan");
  });

  it("treats emptyBundlePlan as not billable", () => {
    const cells = buildStudentMonthlyPaymentCells(input({ plans: [emptyBundlePlan("sec1", "CLP")] }), true);
    expect(cells.every((cell) => cell.status === "no-plan")).toBe(true);
  });

  it("lets an approved payment win over included", () => {
    const cells = buildStudentMonthlyPaymentCells(
      input({
        plans: [tagged({ bundleState: "included", monthlyFee: 0 })],
        payments: [
          {
            id: "p1",
            sectionId: "sec1",
            month: 5,
            year: 2026,
            amount: 0,
            status: "approved",
            receiptSignedUrl: null,
          },
        ],
      }),
      true,
    );
    expect(cells[4]?.status).toBe("approved");
  });
});

describe("resolveCurrentSectionPlan", () => {
  it("returns the tagged charge for the current month", () => {
    expect(resolveCurrentSectionPlan(input(), true)?.monthlyFee).toBe(30000);
  });

  it("returns null for emptyBundlePlan", () => {
    expect(resolveCurrentSectionPlan(input({ plans: [emptyBundlePlan("sec1", "CLP")] }), true)).toBeNull();
  });
});
