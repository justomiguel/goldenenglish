// REGRESSION CHECK: a cohort without the plan loads nothing. An inactive plan still loads for its cohort.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadCohortBundlePlan, loadCohortPricingTab } from "@/lib/billing/bundlePricing/server/loadCohortBundlePlan";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

const m = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: m.client }));
vi.mock("@/lib/dashboard/assertAdmin", () => ({ assertAdmin: m.admin }));

describe("loadCohortPricingTab", () => {
  it("loads the tab only for an admin of the owning cohort", async () => {
    const db = bundleDbFixture();
    m.client.mockResolvedValue(db.client);
    m.admin.mockResolvedValue({});
    await expect(loadCohortPricingTab("cohort")).resolves.toMatchObject({
      plan: { id: "plan" },
      dropInPage: { total: 0 },
    });
    await expect(loadCohortPricingTab("other-cohort")).resolves.toBeNull();
    db.errors.drop_in_bookings = { message: "boom" };
    await expect(loadCohortPricingTab("cohort")).resolves.toBeNull();
    m.admin.mockRejectedValue(new Error("no"));
    await expect(loadCohortPricingTab("cohort")).resolves.toBeNull();
    m.client.mockRejectedValue(new Error("missing"));
    await expect(loadCohortPricingTab("cohort")).resolves.toBeNull();
  });
});

describe("loadCohortBundlePlan", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns the plan only for the cohort that owns it", async () => {
    const db = bundleDbFixture();
    const plan = await loadCohortBundlePlan(db.client, "cohort");
    expect(plan?.id).toBe("plan");
    expect(plan?.groups.length).toBeGreaterThan(0);
    await expect(loadCohortBundlePlan(db.client, "other-cohort")).resolves.toBeNull();
  });

  it("still loads an inactive plan for the owning cohort", async () => {
    const db = bundleDbFixture({}, bundlePlanFixture({ isActive: false }));
    const plan = await loadCohortBundlePlan(db.client, "cohort");
    expect(plan?.isActive).toBe(false);
  });

  it("returns null when the plan table is missing", async () => {
    const db = fakeBundleDb();
    db.errors.cohort_bundle_price_plans = { message: "missing", code: "42P01" };
    await expect(loadCohortBundlePlan(db.client, "cohort")).resolves.toBeNull();
  });

  it("returns null when a later plan read fails", async () => {
    const db = bundleDbFixture();
    db.errors.cohort_bundle_price_groups = { message: "boom", code: "XX000" };
    await expect(loadCohortBundlePlan(db.client, "cohort")).resolves.toBeNull();
  });
});
