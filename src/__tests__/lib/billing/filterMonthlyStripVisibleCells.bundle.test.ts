import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { filterMonthlyStripVisibleCells } from "@/lib/billing/filterMonthlyStripVisibleCells";

// REGRESSION CHECK: an included month stays visible so the family sees why it costs nothing.

describe("filterMonthlyStripVisibleCells with bundle months", () => {
  it("keeps included and pending-price months and hides paid months", () => {
    const row = bundleRowFixture("a", [[1, "included"], [2, "needs_review"], [3, "priced"]], [3]);
    const visible = filterMonthlyStripVisibleCells(row.cells, { hideNonBillableMonths: true, hideSettledMonths: true });
    expect(visible.map((c) => c.status)).toEqual(["included", "needs-review"]);
  });
});
