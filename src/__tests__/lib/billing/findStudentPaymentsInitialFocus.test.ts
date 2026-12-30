import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { findStudentPaymentsInitialFocus } from "@/lib/billing/findStudentPaymentsInitialFocus";

// REGRESSION CHECK: before the cohort starts, the focus goes to the first open bundle month.

const view = { todayYear: 2026, todayMonth: 12 };

describe("findStudentPaymentsInitialFocus", () => {
  it("opens the first open bundle month", () => {
    const rows = [bundleRowFixture("a", [[1, "included"]]), bundleRowFixture("b", [[1, "priced"], [2, "priced"]], [1])];
    expect(findStudentPaymentsInitialFocus({ ...view, rows })).toEqual({ sectionId: "b", month: 2 });
  });

  it("keeps the current month for other rows", () => {
    expect(findStudentPaymentsInitialFocus({ ...view, rows: [bundleRowFixture("a", [])] })).toEqual({ sectionId: "a", month: 12 });
    expect(findStudentPaymentsInitialFocus({ ...view, rows: [] })).toBeNull();
  });
});
