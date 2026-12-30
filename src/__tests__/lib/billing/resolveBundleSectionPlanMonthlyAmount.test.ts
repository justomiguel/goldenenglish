/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { resolveBundleSectionPlanMonthlyAmount } from "@/lib/billing/resolveBundleSectionPlanMonthlyAmount";
import { emptyBundlePlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: included and needs_review are not payable. Scholarships apply after the full-month charge.

vi.mock("@/lib/billing/resolveSectionPlanMonthlyAmountSupport", () => ({
  loadAnnualSettlementsForEnrollment: vi.fn(async () => []),
  loadScholarshipRowsForEnrollment: vi.fn(async () => [
    {
      id: "sch",
      discount_percent: 50,
      note: null,
      valid_from_year: 2026,
      valid_from_month: 8,
      valid_until_year: 2026,
      valid_until_month: 8,
      is_active: true,
    },
  ]),
}));

const priced: SectionFeePlan = {
  id: "bundle:stu:sec:2026-8",
  sectionId: "sec",
  effectiveFromYear: 2026,
  effectiveFromMonth: 8,
  monthlyFee: 30000,
  currency: "CLP",
  archivedAt: null,
  bundleState: "priced",
};

describe("resolveBundleSectionPlanMonthlyAmount", () => {
  it("returns no_plan for the empty placeholder", async () => {
    await expect(
      resolveBundleSectionPlanMonthlyAmount({} as never, emptyBundlePlan("sec", "CLP"), "enr", 2026, 8, false),
    ).resolves.toEqual({ code: "no_plan" });
  });

  it("rejects included and needs_review with their codes", async () => {
    await expect(
      resolveBundleSectionPlanMonthlyAmount(
        {} as never,
        { ...priced, bundleState: "included", monthlyFee: 0 },
        "enr",
        2026,
        8,
        false,
      ),
    ).resolves.toEqual({ code: "bundle_included" });
    await expect(
      resolveBundleSectionPlanMonthlyAmount(
        {} as never,
        { ...priced, bundleState: "needs_review", monthlyFee: 0 },
        "enr",
        2026,
        8,
        false,
      ),
    ).resolves.toEqual({ code: "bundle_month_review_pending" });
  });

  it("applies the scholarship after the full-month priced amount", async () => {
    const result = await resolveBundleSectionPlanMonthlyAmount({} as never, priced, "enr", 2026, 8, false);
    expect(result.code).toBe("ok");
    if (result.code === "ok") {
      expect(result.amount).toBe(15000);
      expect(result.proration.full).toBe(true);
    }
  });

  it("skips scholarships when ignoreScholarships is true", async () => {
    const result = await resolveBundleSectionPlanMonthlyAmount({} as never, priced, "enr", 2026, 8, true);
    expect(result.code).toBe("ok");
    if (result.code === "ok") expect(result.amount).toBe(30000);
  });
});
