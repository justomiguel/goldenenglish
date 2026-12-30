import { describe, expect, it } from "vitest";
import { bundleChargeToPlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { referenceSectionFeePlan } from "@/lib/billing/referenceSectionFeePlan";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a bundle section before its first month uses the first charge.

const fallback: SectionFeePlan = {
  id: "plan-1",
  sectionId: "sec-1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 90000,
  currency: "CLP",
  archivedAt: null,
};

const jan = bundleChargeToPlan({
  studentId: "stu",
  sectionId: "sec-1",
  year: 2027,
  month: 1,
  amount: 30000,
  state: "priced",
  currency: "CLP",
});

describe("referenceSectionFeePlan", () => {
  it("uses the first later bundle charge before the cohort starts", () => {
    expect(referenceSectionFeePlan([jan], 2026, 12)?.monthlyFee).toBe(30000);
  });

  it("keeps the effective section plan outside the bundle cohort", () => {
    expect(referenceSectionFeePlan([fallback], 2026, 12)?.monthlyFee).toBe(90000);
  });
});
