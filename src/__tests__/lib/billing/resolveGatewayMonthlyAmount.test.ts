import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_BUNDLE_CHARGES, indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { SectionPlanAmountResult } from "@/lib/billing/resolveSectionPlanMonthlyAmount";

// REGRESSION CHECK: a confirmed gateway payment is kept when the bundle price changed meanwhile.

const mocks = vi.hoisted(() => ({ plan: vi.fn(), load: vi.fn(), warn: vi.fn() }));
vi.mock("@/lib/billing/resolveSectionPlanMonthlyAmount", () => ({ resolveSectionPlanMonthlyAmount: mocks.plan }));
vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({ loadBundleCharges: mocks.load }));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerWarn: mocks.warn }));

import { resolveGatewayMonthlyAmount, splitChangedBundleCheckout } from "@/lib/billing/resolveGatewayMonthlyAmount";

const admin = {} as never;
const charges = indexBundleCharges(["a", "b"], "CLP", []);
const ok = (amount: number, currency = "CLP"): SectionPlanAmountResult => ({
  code: "ok", amount, currency, proration: { numerator: 1, denominator: 1, full: true },
});
const review: SectionPlanAmountResult = { code: "bundle_month_review_pending" };
const resolve = (amount: number, currency = "CLP") =>
  resolveGatewayMonthlyAmount(admin, "s", "a", 2027, 1, { amount, currency });
const split = (lines: [string, SectionPlanAmountResult][], amount: number, index = charges) =>
  splitChangedBundleCheckout({
    charges: index, studentId: "s", amount, currency: "CLP",
    lines: lines.map(([sectionId, plan]) => ({ sectionId, plan })),
  });

describe("resolveGatewayMonthlyAmount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.load.mockResolvedValue(charges);
  });

  it("keeps the plain lookup outside the bundle cohort", async () => {
    mocks.load.mockResolvedValue(EMPTY_BUNDLE_CHARGES);
    mocks.plan.mockResolvedValue(ok(100));
    expect(await resolve(90)).toEqual(ok(100));
    expect(mocks.plan).toHaveBeenCalledWith(admin, "s", "a", 2027, 1);
  });

  it("returns the plan when the amount matches", async () => {
    mocks.plan.mockResolvedValue(ok(100));
    expect(await resolve(100)).toEqual(ok(100));
    expect(mocks.warn).not.toHaveBeenCalled();
  });

  it("records the paid amount when the price changed", async () => {
    mocks.plan.mockResolvedValue(review);
    expect(await resolve(90)).toEqual(ok(90));
    expect(mocks.warn).toHaveBeenCalledOnce();
    mocks.plan.mockResolvedValue(ok(100));
    const paid = { amount: 80, currency: "CLP", bundleCharges: charges };
    expect(await resolveGatewayMonthlyAmount(admin, "s", "a", 2027, 1, paid)).toEqual(ok(80));
    expect(mocks.warn).toHaveBeenCalledOnce();
  });

  it("keeps the plan for another currency", async () => {
    mocks.plan.mockResolvedValue(review);
    expect(await resolve(90, "USD")).toEqual(review);
  });
});

describe("splitChangedBundleCheckout", () => {
  it("leaves matching and unrelated checkouts alone", async () => {
    expect(await split([["a", ok(100)], ["b", ok(50)]], 150)).toBeNull();
    expect(await split([["a", ok(100)]], 90, EMPTY_BUNDLE_CHARGES)).toBeNull();
    expect(await split([["a", ok(100)], ["x", review]], 90)).toBeNull();
    expect(await split([["a", ok(100)], ["x", ok(50, "USD")]], 90)).toBeNull();
    expect(await split([["a", ok(100)], ["x", ok(50)]], 40)).toBeNull();
  });

  it("spreads the paid total over the bundle sections", async () => {
    expect(await split([["a", ok(100)], ["x", ok(50)], ["b", ok(100)]], 350)).toEqual([
      { sectionId: "a", amount: 150, currency: "CLP" },
      { sectionId: "x", amount: 50, currency: "CLP" },
      { sectionId: "b", amount: 150, currency: "CLP" },
    ]);
    expect(await split([["a", review], ["b", review]], 100)).toEqual([
      { sectionId: "a", amount: 50, currency: "CLP" },
      { sectionId: "b", amount: 50, currency: "CLP" },
    ]);
  });
});
