import { describe, expect, it } from "vitest";
import { bundleRowFixture } from "@/__tests__/helpers/bundleRowFixture";
import { buildFamilyPaymentsSummary } from "@/lib/billing/buildFamilyPaymentsSummary";
import { bundlePricePendingFlag, pickerLabelsForChild } from "@/lib/billing/bundlePricePending";

// REGRESSION CHECK: a student whose price waits for confirmation is not shown as settled.

const labels = { pending: "{name} {amount}", settled: "{name} ok" };
const child = (rows: ReturnType<typeof bundleRowFixture>[]) =>
  buildFamilyPaymentsSummary([
    { studentId: "s", displayName: "Ana", financialAccessActive: true, invoices: [], monthlyView: { todayYear: 2027, todayMonth: 1, rows } },
  ]).children[0];

describe("bundlePricePending", () => {
  it("flags only views with a month in review", () => {
    expect(child([bundleRowFixture("a", [[1, "needs_review"]])])).toMatchObject({ pricePending: true });
    expect(child([bundleRowFixture("a", [[1, "priced"]])])).not.toHaveProperty("pricePending");
    expect(bundlePricePendingFlag([])).toEqual({});
  });

  it("replaces the settled label when the price is pending", () => {
    expect(pickerLabelsForChild(labels, true, "Pending").settled).toBe("{name} — Pending");
    expect(pickerLabelsForChild(labels, false, "Pending")).toBe(labels);
    expect(pickerLabelsForChild(labels, true, undefined)).toBe(labels);
  });
});
