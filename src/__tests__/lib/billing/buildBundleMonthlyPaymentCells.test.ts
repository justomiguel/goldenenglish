import { describe, expect, it } from "vitest";
import { buildBundleMonthlyPaymentCells, currentBundlePlan } from "@/lib/billing/buildBundleMonthlyPaymentCells";
import { bundleChargeToPlan, emptyBundlePlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { periodIndex } from "@/lib/billing/scholarshipPeriod";
import type {
  BuildStudentMonthlyPaymentsRowInput,
  StudentMonthlyPaymentRecord,
} from "@/lib/billing/studentMonthlyPaymentsRowModel";
import type { BundleChargeState } from "@/types/bundlePricing";

// REGRESSION CHECK: bundle cells use full-month charges and keep payments without a charge.

const plan = (month: number, state: BundleChargeState = "priced", amount = 100) =>
  bundleChargeToPlan({ studentId: "s", sectionId: "a", year: 2027, month, amount, state, currency: "CLP" });
const pay = (month: number, status: StudentMonthlyPaymentRecord["status"], receipt: string | null = null) => ({
  id: `p${month}`, sectionId: "a", month, year: 2027, amount: 80, status, receiptSignedUrl: receipt,
});
const input = (over: Partial<BuildStudentMonthlyPaymentsRowInput> = {}): BuildStudentMonthlyPaymentsRowInput => ({
  sectionId: "a", sectionName: "A", cohortName: "C", plans: [plan(1)], payments: [], scholarship: [],
  todayYear: 2027, todayMonth: 1, sectionStartsOn: "2027-01-04", sectionEndsOn: "2027-12-20",
  studentEnrolledAt: null, scheduleSlots: [], sectionEnrollmentFeeAmount: 0, ...over,
});
const half = { discount_percent: 50, valid_from_year: 2027, valid_from_month: 1, valid_until_year: null, valid_until_month: null, is_active: true };

describe("buildBundleMonthlyPaymentCells", () => {
  it("maps charges and payments to statuses", () => {
    const cells = buildBundleMonthlyPaymentCells(input({
      plans: [plan(1), plan(2), plan(3), plan(4), plan(5, "priced", 0), plan(6, "included"), plan(7, "needs_review"), plan(8), plan(9, "included")],
      payments: [pay(2, "rejected"), pay(3, "pending", "r"), pay(4, "pending"), pay(8, "exempt"), pay(9, "approved")],
    }));
    expect(cells.map((c) => c.status).slice(0, 10)).toEqual([
      "due", "rejected", "pending", "due", "exempt", "included", "needs-review", "exempt", "approved", "no-plan",
    ]);
    expect(cells[0]).toMatchObject({ expectedAmount: 100, isCurrent: true, proration: null, bundleState: "priced" });
    expect(cells[6].expectedAmount).toBeNull();
    expect("bundleState" in cells[9]).toBe(false);
  });

  it("applies scholarships unless a settlement covers the month", () => {
    const cells = buildBundleMonthlyPaymentCells(input({
      plans: [plan(1), plan(2)], scholarship: half, annualSettlementCoverage: new Set([periodIndex(2027, 2)]),
    }));
    expect(cells[0]).toMatchObject({ expectedAmount: 50, originalExpectedAmount: 100, scholarshipDiscountPercent: 50 });
    expect(cells[1]).toMatchObject({ expectedAmount: 100, scholarshipDiscountPercent: null });
  });

  it("shows recorded payments in months without a charge", () => {
    const cells = buildBundleMonthlyPaymentCells(input({
      plans: [emptyBundlePlan("a", "CLP")],
      payments: [pay(1, "approved"), { ...pay(2, "exempt"), amount: null }, pay(3, "rejected")],
    }));
    expect(cells[0]).toMatchObject({ status: "approved", expectedAmount: 80, currency: "CLP" });
    expect(cells[1]).toMatchObject({ status: "exempt", expectedAmount: 0 });
    expect(cells[2].status).toBe("no-plan");
    expect(buildBundleMonthlyPaymentCells(input({ plans: [] }))[0].status).toBe("no-plan");
  });

  it("builds a later year without a current month", () => {
    const cells = buildBundleMonthlyPaymentCells(input({ todayYear: 2026, viewYear: 2027 }));
    expect(cells[0]).toMatchObject({ year: 2027, status: "due", isCurrent: false });
  });
});

describe("currentBundlePlan", () => {
  it("returns the next charge before the cohort starts", () => {
    expect(currentBundlePlan(input({ todayYear: 2026, todayMonth: 12 }))?.monthlyFee).toBe(100);
    expect(currentBundlePlan(input({ plans: [emptyBundlePlan("a", "CLP")] }))).toBeNull();
  });
});
