// REGRESSION CHECK: saving settings never inserts or moves the plan row.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveBundlePlanSettings } from "@/lib/billing/bundlePricing/server/saveBundlePlanSettings";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: vi.fn(async () => true),
}));

describe("saveBundlePlanSettings", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("updates flags and keeps the same plan row", async () => {
    const db = bundleDbFixture();
    const result = await saveBundlePlanSettings(db.client, "cohort", {
      isActive: false,
      dropInAmount: "",
      allowDiscountRequest: false,
    });
    expect(result).toEqual({ ok: true });
    expect(db.tables.cohort_bundle_price_plans).toHaveLength(1);
    expect(db.tables.cohort_bundle_price_plans[0]).toMatchObject({
      id: "plan",
      cohort_id: "cohort",
      is_active: false,
      drop_in_amount: null,
      allow_discount_request: false,
    });
  });

  it("rejects an invalid drop-in amount and another cohort", async () => {
    const db = bundleDbFixture();
    await expect(
      saveBundlePlanSettings(db.client, "cohort", {
        isActive: true,
        dropInAmount: -1,
        allowDiscountRequest: true,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_amount_invalid" });
    await expect(
      saveBundlePlanSettings(db.client, "other-cohort", {
        isActive: true,
        dropInAmount: 9000,
        allowDiscountRequest: true,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_not_available" });
  });
});
