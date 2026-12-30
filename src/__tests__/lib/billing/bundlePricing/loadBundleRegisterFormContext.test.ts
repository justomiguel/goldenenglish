// REGRESSION CHECK: a missing plan, an inactive plan, or a read error returns null so /register keeps the current picker.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

const createAdminClient = vi.hoisted(() => vi.fn());
const getBrandForRequest = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => createAdminClient(),
}));
vi.mock("@/lib/brand/server", () => ({
  getBrandForRequest: () => getBrandForRequest(),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
  logServerException: vi.fn(),
}));

import { loadBundleRegisterFormContext } from "@/lib/billing/bundlePricing/server/loadBundleRegisterFormContext";

describe("loadBundleRegisterFormContext", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    getBrandForRequest.mockResolvedValue({
      contactEmail: "hola@example.com",
      contactPhone: "+56 9 0000 0000",
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("returns null when there is no plan", async () => {
    createAdminClient.mockResolvedValue(fakeBundleDb().client);
    await expect(
      loadBundleRegisterFormContext({ offeredSectionIds: ["w1"], locale: "en" }),
    ).resolves.toBeNull();
  });

  it("returns null when the plan is inactive", async () => {
    const db = bundleDbFixture({}, bundlePlanFixture({ isActive: false }));
    createAdminClient.mockResolvedValue(db.client);
    await expect(
      loadBundleRegisterFormContext({ offeredSectionIds: ["w1"], locale: "en" }),
    ).resolves.toBeNull();
  });

  it("returns null when the plan table is missing or the client throws", async () => {
    const missing = fakeBundleDb();
    missing.errors.cohort_bundle_price_plans = { message: "missing", code: "42P01" };
    createAdminClient.mockResolvedValue(missing.client);
    await expect(
      loadBundleRegisterFormContext({ offeredSectionIds: ["w1"], locale: "en" }),
    ).resolves.toBeNull();
    createAdminClient.mockRejectedValue(new Error("offline"));
    await expect(
      loadBundleRegisterFormContext({ offeredSectionIds: ["w1"], locale: "en" }),
    ).resolves.toBeNull();
  });

  it("keeps offered non-archived sections and brand contact", async () => {
    const plan = bundlePlanFixture();
    plan.sections = plan.sections.map((s) => (s.id === "w5" ? { ...s, archived: true } : s));
    const db = bundleDbFixture({}, plan);
    createAdminClient.mockResolvedValue(db.client);
    const ctx = await loadBundleRegisterFormContext({
      offeredSectionIds: ["w1", "w5", "other"],
      locale: "en",
    });
    expect(ctx).not.toBeNull();
    expect(ctx?.today).toBe("2026-12-30");
    expect(ctx?.offeredPlanSectionIds).toEqual(["w1"]);
    expect(ctx?.plan.sections.map((s) => s.id)).toContain("w1");
    expect(ctx?.plan.sections.map((s) => s.id)).not.toContain("w5");
    expect(ctx?.contact).toEqual({ email: "hola@example.com", phone: "+56 9 0000 0000" });
    expect(ctx?.copy.picker.title).toBe("Choose classes");
  });

  it("returns null when the form offers no plan section", async () => {
    createAdminClient.mockResolvedValue(bundleDbFixture().client);
    await expect(loadBundleRegisterFormContext({ offeredSectionIds: [], locale: "en" })).resolves.toBeNull();
    expect(createAdminClient).not.toHaveBeenCalled();
    await expect(loadBundleRegisterFormContext({ offeredSectionIds: ["other"], locale: "en" })).resolves.toBeNull();
  });

  it("hides the contact when the request brand fails", async () => {
    const db = bundleDbFixture();
    createAdminClient.mockResolvedValue(db.client);
    getBrandForRequest.mockRejectedValue(new Error("no brand"));
    const ctx = await loadBundleRegisterFormContext({
      offeredSectionIds: ["w1"],
      locale: "es",
    });
    expect(ctx?.contact).toEqual({ email: "", phone: "" });
  });
});
