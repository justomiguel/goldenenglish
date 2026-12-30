// REGRESSION CHECK: inclusions stay one level and stay inside the plan cohort.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveBundleInclusions } from "@/lib/billing/bundlePricing/server/saveBundleInclusions";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: vi.fn(async () => true),
}));

describe("saveBundleInclusions", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("replaces the included sections", async () => {
    const db = bundleDbFixture();
    await expect(saveBundleInclusions(db.client, "cohort", "t1", ["w5"])).resolves.toEqual({ ok: true });
    const rows = db.tables.cohort_bundle_included_sections.filter((r) => r.section_id === "t1");
    expect(rows.map((r) => r.included_section_id)).toEqual(["w5"]);
  });

  it("rejects a cycle and a foreign section", async () => {
    const db = bundleDbFixture();
    await expect(saveBundleInclusions(db.client, "cohort", "w4", ["t1"])).resolves.toEqual({
      ok: false,
      code: "bundle_inclusion_cycle",
    });
    await expect(saveBundleInclusions(db.client, "cohort", "t1", ["other"])).resolves.toEqual({
      ok: false,
      code: "bundle_cohort_mix",
    });
  });
});
