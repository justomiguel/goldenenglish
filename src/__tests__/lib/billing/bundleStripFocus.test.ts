import { describe, expect, it } from "vitest";
import { bundleRowFixture as row } from "@/__tests__/helpers/bundleRowFixture";
import { bundleSummaryYear, isBundleRow, isIncludedOnlyRow, pickBundleFocus } from "@/lib/billing/bundleStripFocus";

// REGRESSION CHECK: the payments view opens on a charged month when the cohort starts later.

const included = row("inc", [[1, "included"]]);
const paid = row("paid", [[1, "priced"]], [1]);
const open = row("open", [[1, "priced"], [2, "needs_review"]], [1]);
const none = row("none", []);

describe("bundleStripFocus", () => {
  it("detects bundle rows and included-only rows", () => {
    expect(isBundleRow(open)).toBe(true);
    expect(isBundleRow(none)).toBe(false);
    expect(isIncludedOnlyRow(included)).toBe(true);
    expect(isIncludedOnlyRow(paid)).toBe(false);
    expect(isIncludedOnlyRow(none)).toBe(false);
  });

  it("prefers an open month, then a paid month, then an included month", () => {
    expect(pickBundleFocus([included, paid, open])).toEqual({ sectionId: "open", month: 2 });
    expect(pickBundleFocus([included, paid])).toEqual({ sectionId: "paid", month: 1 });
    expect(pickBundleFocus([included])).toEqual({ sectionId: "inc", month: 1 });
    expect(pickBundleFocus([none])).toBeNull();
  });

  it("labels the summary with the later year only when all rows use it", () => {
    const view = { todayYear: 2026, todayMonth: 12 };
    expect(bundleSummaryYear({ ...view, rows: [open, paid] })).toBe(2027);
    expect(bundleSummaryYear({ ...view, rows: [open, none] })).toBe(2026);
    expect(bundleSummaryYear({ ...view, rows: [] })).toBe(2026);
  });
});
