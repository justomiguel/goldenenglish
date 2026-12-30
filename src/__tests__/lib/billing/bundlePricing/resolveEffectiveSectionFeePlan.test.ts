import { describe, expect, it } from "vitest";
import { emptyBundlePlan, bundleChargeToPlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { resolveEffectiveSectionFeePlan } from "@/lib/billing/resolveEffectiveSectionFeePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a bundle charge applies to exactly one month. Legacy plans keep the window rule.

const legacy: SectionFeePlan = {
  id: "p1",
  sectionId: "sec",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 100,
  currency: "USD",
  archivedAt: null,
};

describe("resolveEffectiveSectionFeePlan bundle branch", () => {
  it("returns the charge for that exact month", () => {
    const jan = bundleChargeToPlan({
      studentId: "s",
      sectionId: "w1",
      year: 2027,
      month: 1,
      amount: 24000,
      state: "priced",
      currency: "CLP",
    });
    const feb = bundleChargeToPlan({
      studentId: "s",
      sectionId: "w1",
      year: 2027,
      month: 2,
      amount: 24000,
      state: "priced",
      currency: "CLP",
    });
    expect(resolveEffectiveSectionFeePlan([jan, feb], 2027, 1)?.monthlyFee).toBe(24000);
    expect(resolveEffectiveSectionFeePlan([jan, feb], 2027, 2)?.id).toBe(feb.id);
    expect(resolveEffectiveSectionFeePlan([jan, feb], 2027, 3)).toBeNull();
  });

  it("does not use a later bundle month as a window", () => {
    const later = bundleChargeToPlan({
      studentId: "s",
      sectionId: "w1",
      year: 2027,
      month: 2,
      amount: 1000,
      state: "included",
      currency: "CLP",
    });
    expect(resolveEffectiveSectionFeePlan([later], 2027, 3)).toBeNull();
  });

  it("keeps the legacy window when no plan carries a bundle state", () => {
    expect(resolveEffectiveSectionFeePlan([legacy], 2026, 5)?.id).toBe("p1");
    expect(resolveEffectiveSectionFeePlan([legacy], 2025, 12)).toBeNull();
  });

  it("finds the empty bundle fallback for a covered section with no charge", () => {
    const empty = emptyBundlePlan("w1", "CLP");
    expect(resolveEffectiveSectionFeePlan([empty], 2027, 1)?.monthlyFee).toBe(0);
  });
});
