import { describe, expect, it } from "vitest";
import {
  EMPTY_BUNDLE_CHARGES,
  bundleChargeToPlan,
  emptyBundlePlan,
  hasBundlePlans,
  indexBundleCharges,
} from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { BundleMonthCharge } from "@/types/bundlePricing";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a covered section must not fall back to a section_fee_plans row.

const charge: BundleMonthCharge = {
  studentId: "stu",
  sectionId: "w1",
  year: 2027,
  month: 1,
  amount: 24000,
  state: "priced",
  currency: "CLP",
};

const fallback: SectionFeePlan[] = [
  {
    id: "legacy",
    sectionId: "other",
    effectiveFromYear: 2026,
    effectiveFromMonth: 1,
    monthlyFee: 100,
    currency: "USD",
    archivedAt: null,
  },
];

describe("bundleChargePlans", () => {
  it("carries one month charge as a section fee plan", () => {
    expect(bundleChargeToPlan(charge)).toMatchObject({
      id: "bundle:stu:w1:2027-1",
      sectionId: "w1",
      effectiveFromYear: 2027,
      effectiveFromMonth: 1,
      monthlyFee: 24000,
      bundleState: "priced",
    });
  });

  it("builds an empty priced plan for a covered section", () => {
    expect(emptyBundlePlan("w1", "CLP")).toMatchObject({
      id: "bundle:w1",
      monthlyFee: 0,
      bundleState: "priced",
      currency: "CLP",
    });
  });

  it("detects bundle plans and keeps the empty index inert", () => {
    expect(hasBundlePlans(fallback)).toBe(false);
    expect(hasBundlePlans([bundleChargeToPlan(charge)])).toBe(true);
    expect(EMPTY_BUNDLE_CHARGES.covers("w1")).toBe(false);
    expect(EMPTY_BUNDLE_CHARGES.plansFor("stu", "w1", fallback)).toBe(fallback);
    expect(EMPTY_BUNDLE_CHARGES.charges).toEqual([]);
  });

  it("indexes charges and uses the empty plan when a covered section has none", () => {
    const index = indexBundleCharges(["w1", "w2"], "CLP", [charge, { ...charge, month: 2, amount: 24000 }]);
    expect(index.covers("w1")).toBe(true);
    expect(index.covers("other")).toBe(false);
    expect(index.plansFor("stu", "other", fallback)).toBe(fallback);
    expect(index.plansFor("stu", "w1", fallback).map((p) => p.monthlyFee)).toEqual([24000, 24000]);
    expect(index.plansFor("stu", "w2", fallback)).toEqual([emptyBundlePlan("w2", "CLP")]);
    expect(index.charges).toHaveLength(2);
  });
});
