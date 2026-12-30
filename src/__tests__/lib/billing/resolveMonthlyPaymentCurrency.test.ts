/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EMPTY_BUNDLE_CHARGES, indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { resolveMonthlyPaymentCurrency } from "@/lib/billing/resolveMonthlyPaymentCurrency";

// REGRESSION CHECK: a notice for a bundle month without a price still uses the plan currency.

const m = vi.hoisted(() => ({ load: vi.fn(), resolve: vi.fn() }));
vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({ loadBundleCharges: m.load }));
vi.mock("@/lib/billing/resolveSectionPlanMonthlyAmount", () => ({ resolveSectionPlanMonthlyAmount: m.resolve }));

const run = () => resolveMonthlyPaymentCurrency({} as SupabaseClient, "s", "a", 2027, 1);

describe("resolveMonthlyPaymentCurrency", () => {
  it("uses the bundle currency", async () => {
    m.load.mockResolvedValue(indexBundleCharges(["a"], "CLP", []));
    expect(await run()).toBe("CLP");
    expect(m.resolve).not.toHaveBeenCalled();
  });

  it("keeps the plan currency and the USD fallback elsewhere", async () => {
    m.load.mockResolvedValue(EMPTY_BUNDLE_CHARGES);
    m.resolve.mockResolvedValueOnce({ code: "ok", currency: "ARS" }).mockResolvedValueOnce({ code: "no_plan" });
    expect(await run()).toBe("ARS");
    expect(await run()).toBe("USD");
  });
});
