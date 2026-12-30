import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { historyAmountBySlot } from "@/lib/billing/historyAmountBySlot";

// REGRESSION CHECK: history shows the recorded amount of a bundle month.

describe("historyAmountBySlot", () => {
  it("uses the recorded amount for bundle months and the full month elsewhere", () => {
    const row = bundleRowFixture("a", [[1, "priced"], [2, "priced"], [3, "priced"]], [1]);
    row.cells[0] = { ...row.cells[0]!, recordedAmount: 60 };
    row.cells[2] = { ...row.cells[2]!, bundleState: undefined };
    const map = historyAmountBySlot({ todayYear: 2027, todayMonth: 1, rows: [row] });
    expect([...map]).toEqual([["a:2027:1", 60], ["a:2027:3", 100]]);
  });
});
