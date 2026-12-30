import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { buildStudentPaymentsYearSummary } from "@/lib/billing/buildStudentPaymentsYearSummary";

// REGRESSION CHECK: charges of next year count as upcoming and label the summary with that year.

describe("buildStudentPaymentsYearSummary with bundle months", () => {
  it("counts a later year as upcoming", () => {
    const rows = [bundleRowFixture("a", [[1, "priced"], [2, "needs_review"]])];
    expect(buildStudentPaymentsYearSummary({ todayYear: 2026, todayMonth: 12, rows })).toMatchObject({
      year: 2027, upcoming: 100, overdue: 0, totalDebt: 100,
    });
  });
});
