import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { buildDefaultExpandedBySection, pickInitialMonthlyStripFocus } from "@/lib/student/studentMonthlyPaymentsStripState";

// REGRESSION CHECK: the strip skips an included-only row when another bundle row is open.

const opts = { hideNonBillableMonths: true, hideSettledMonths: true };

describe("pickInitialMonthlyStripFocus", () => {
  it("picks the open bundle month", () => {
    const rows = [bundleRowFixture("a", [[1, "included"]]), bundleRowFixture("b", [[2, "priced"]])];
    expect(pickInitialMonthlyStripFocus(rows, opts, 12)).toEqual({ sectionId: "b", month: 2 });
  });

  it("returns null without rows or visible months", () => {
    expect(pickInitialMonthlyStripFocus([], opts, 12)).toBeNull();
    expect(pickInitialMonthlyStripFocus([bundleRowFixture("a", [])], opts, 12)).toBeNull();
  });
});

describe("buildDefaultExpandedBySection", () => {
  it("opens included-only rows and keeps paid rows closed", () => {
    const rows = [
      bundleRowFixture("inc", [[1, "included"]]),
      bundleRowFixture("paid", [[1, "priced"]], [1]),
      bundleRowFixture("open", [[1, "needs_review"]]),
    ];
    expect(buildDefaultExpandedBySection(rows)).toEqual({ inc: true, paid: false, open: true });
  });
});
