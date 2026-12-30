import { describe, expect, it } from "vitest";
import { taggedSectionMonthlyFee } from "@/lib/billing/taggedSectionMonthlyFee";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: included is 0. Review and a missing charge have no payable amount.

function plan(over: Partial<SectionFeePlan>): SectionFeePlan {
  return {
    id: "bundle:stu:sec:2026-8",
    sectionId: "sec",
    effectiveFromYear: 2026,
    effectiveFromMonth: 8,
    monthlyFee: 30000,
    currency: "CLP",
    archivedAt: null,
    bundleState: "priced",
    ...over,
  };
}

describe("taggedSectionMonthlyFee", () => {
  it("returns the priced amount", () => {
    expect(taggedSectionMonthlyFee(plan({}))).toEqual({ amount: 30000, currency: "CLP" });
  });

  it("returns 0 for included and null for review, empty, or missing", () => {
    expect(taggedSectionMonthlyFee(plan({ bundleState: "included", monthlyFee: 0 }))).toEqual({
      amount: 0,
      currency: "CLP",
    });
    expect(taggedSectionMonthlyFee(plan({ bundleState: "needs_review", monthlyFee: 0 }))).toEqual({
      amount: null,
      currency: "CLP",
    });
    expect(
      taggedSectionMonthlyFee(
        plan({ id: "bundle:sec", monthlyFee: 0, effectiveFromYear: 2000, effectiveFromMonth: 1 }),
      ),
    ).toEqual({ amount: null, currency: "CLP" });
    expect(taggedSectionMonthlyFee(null)).toEqual({ amount: null, currency: null });
  });
});
