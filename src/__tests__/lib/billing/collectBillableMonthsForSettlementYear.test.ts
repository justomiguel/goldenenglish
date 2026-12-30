/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const resolveSectionPlanMonthlyAmount = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/resolveSectionPlanMonthlyAmount", () => ({
  resolveSectionPlanMonthlyAmount: (...args: unknown[]) => resolveSectionPlanMonthlyAmount(...args),
}));

import { collectBillableMonthsForSettlementYear } from "@/lib/billing/collectBillableMonthsForSettlementYear";

// REGRESSION CHECK: a covered section is not billable as an annual settlement.

describe("collectBillableMonthsForSettlementYear", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns bundleCovered and no months when the section is covered", async () => {
    loadBundleCharges.mockResolvedValue(indexBundleCharges(["sec-1"], "CLP", []));
    const result = await collectBillableMonthsForSettlementYear({} as never, "stu", "sec-1", 2026);
    expect(result).toEqual({ months: [], currency: expect.any(String), bundleCovered: true });
    expect(resolveSectionPlanMonthlyAmount).not.toHaveBeenCalled();
  });

  it("collects payable months when the section is outside the plan cohort", async () => {
    loadBundleCharges.mockResolvedValue(indexBundleCharges(["other"], "CLP", []));
    resolveSectionPlanMonthlyAmount.mockResolvedValue({
      code: "ok",
      amount: 100,
      currency: "USD",
      proration: { numerator: 1, denominator: 1, full: true },
    });
    const result = await collectBillableMonthsForSettlementYear({} as never, "stu", "sec-1", 2026);
    expect(result.bundleCovered).toBe(false);
    expect(result.months).toHaveLength(12);
    expect(result.currency).toBe("USD");
  });
});
