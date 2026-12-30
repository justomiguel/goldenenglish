// REGRESSION CHECK: a section of another cohort cannot join this plan.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assignBundleSections } from "@/lib/billing/bundlePricing/server/assignBundleSections";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: vi.fn(async () => true),
}));

describe("assignBundleSections", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("assigns a group and toggles drop-in", async () => {
    const db = bundleDbFixture();
    await expect(
      assignBundleSections(db.client, "cohort", [
        { sectionId: "w1", groupId: "formative", dropInEnabled: false },
      ]),
    ).resolves.toEqual({ ok: true });
    expect(db.tables.cohort_bundle_price_sections.find((r) => r.section_id === "w1")).toMatchObject({
      group_id: "formative",
      drop_in_enabled: false,
    });
  });

  it("rejects a foreign section and a missing group", async () => {
    const db = bundleDbFixture();
    await expect(
      assignBundleSections(db.client, "cohort", [
        { sectionId: "other", groupId: "workshops", dropInEnabled: true },
      ]),
    ).resolves.toEqual({ ok: false, code: "bundle_cohort_mix" });
    await expect(
      assignBundleSections(db.client, "cohort", [
        { sectionId: "w1", groupId: "missing", dropInEnabled: true },
      ]),
    ).resolves.toEqual({ ok: false, code: "bundle_group_not_found" });
  });
});
