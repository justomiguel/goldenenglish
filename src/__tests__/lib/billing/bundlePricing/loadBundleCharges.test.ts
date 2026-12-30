import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_BUNDLE_CHARGES } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

// REGRESSION CHECK: without an active plan the index covers nothing. Cohorts without a plan stay unchanged.

const mocks = vi.hoisted(() => ({ createAdminClient: vi.fn() }));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => mocks.createAdminClient(),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

describe("loadBundleCharges", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    mocks.createAdminClient.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("returns the empty index for empty scopes, a missing client, or no plan", async () => {
    await expect(loadBundleCharges({ studentIds: [] })).resolves.toBe(EMPTY_BUNDLE_CHARGES);
    await expect(loadBundleCharges({ sectionIds: [] })).resolves.toBe(EMPTY_BUNDLE_CHARGES);
    mocks.createAdminClient.mockRejectedValue(new Error("no admin"));
    await expect(loadBundleCharges({})).resolves.toBe(EMPTY_BUNDLE_CHARGES);
    const none = fakeBundleDb();
    await expect(loadBundleCharges({}, none.client)).resolves.toBe(EMPTY_BUNDLE_CHARGES);
    const inactive = bundleDbFixture();
    inactive.tables.cohort_bundle_price_plans[0].is_active = false;
    await expect(loadBundleCharges({}, inactive.client)).resolves.toBe(EMPTY_BUNDLE_CHARGES);
  });

  it("returns empty when the requested sections are outside the cohort", async () => {
    const db = bundleDbFixture();
    await expect(loadBundleCharges({ sectionIds: ["other"] }, db.client)).resolves.toBe(EMPTY_BUNDLE_CHARGES);
  });

  it("syncs and indexes stored charges", async () => {
    const db = bundleDbFixture({
      student_bundle_month_charges: [
        {
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 30000,
          state: "priced",
          currency: "CLP",
          cohort_id: "cohort",
        },
      ],
    });
    const index = await loadBundleCharges({ studentIds: ["stu", "stu"], sectionIds: ["w1"] }, db.client);
    expect(index.covers("w1")).toBe(true);
    expect(index.charges).toHaveLength(1);
    expect(index.plansFor("stu", "w1", [])[0].monthlyFee).toBe(30000);
  });

  it("reads every student when the scope omits student ids", async () => {
    const db = bundleDbFixture({
      student_bundle_month_charges: [
        {
          student_id: "stu",
          section_id: "w1",
          year: 2027,
          month: 1,
          amount: 1,
          state: "priced",
          currency: "CLP",
          cohort_id: "cohort",
        },
      ],
    });
    mocks.createAdminClient.mockResolvedValue(db.client);
    const index = await loadBundleCharges({});
    expect(index.charges).toHaveLength(1);
  });

  it("throws after a read failure once a plan is known", async () => {
    const db = bundleDbFixture();
    db.errors.academic_sections = { message: "fail" };
    await expect(loadBundleCharges({ studentIds: ["stu"] }, db.client)).rejects.toBeTruthy();
  });
});
