import { describe, expect, it } from "vitest";
import { bundleChargeToPlan, emptyBundlePlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { bundleDisplayYear, referenceBundlePlan } from "@/lib/billing/bundlePlanPeriod";

// REGRESSION CHECK: a cohort that starts next year must show its charges before it starts.

const charge = (year: number, month: number, monthlyFee = 100) =>
  bundleChargeToPlan({ studentId: "s", sectionId: "a", year, month, amount: monthlyFee, state: "priced", currency: "CLP" });

const jan = charge(2027, 1);
const feb = charge(2027, 2, 200);
const empty = emptyBundlePlan("a", "CLP");

describe("referenceBundlePlan", () => {
  it("uses the charge of the month, the first one before, and the last one after", () => {
    expect(referenceBundlePlan([feb, jan], 2027, 2)).toBe(feb);
    expect(referenceBundlePlan([feb, jan], 2026, 12)).toBe(jan);
    expect(referenceBundlePlan([feb, jan], 2027, 5)).toBe(feb);
  });

  it("falls back to the placeholder or null", () => {
    expect(referenceBundlePlan([empty], 2027, 1)).toBe(empty);
    expect(referenceBundlePlan([], 2027, 1)).toBeNull();
  });
});

describe("bundleDisplayYear", () => {
  it("moves to a later year only when every charge is later", () => {
    expect(bundleDisplayYear([feb, jan], 2026)).toBe(2027);
    expect(bundleDisplayYear([charge(2026, 12), jan], 2026)).toBe(2026);
    expect(bundleDisplayYear([jan], 2028)).toBe(2028);
    expect(bundleDisplayYear([empty], 2026)).toBe(2026);
  });
});
