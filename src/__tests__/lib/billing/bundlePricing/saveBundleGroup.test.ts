// REGRESSION CHECK: a group save validates tiers and never writes the plan row.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteBundleGroup, saveBundleGroup } from "@/lib/billing/bundlePricing/server/saveBundleGroup";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: vi.fn(async () => true),
}));

const group = {
  name: "New group",
  description: "One unit",
  role: "addon" as const,
  unit: "section" as const,
  tiers: [{ units: 1, amount: 10000 }],
  addonAmount: 8000,
  reviewWithOtherPrograms: false,
};

describe("saveBundleGroup", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("creates, edits, and deletes a group", async () => {
    const db = bundleDbFixture();
    const created = await saveBundleGroup(db.client, "cohort", group);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(db.tables.cohort_bundle_price_groups.some((g) => g.id === created.id)).toBe(true);
    const edited = await saveBundleGroup(db.client, "cohort", { ...group, id: created.id, name: "Edited" });
    expect(edited).toEqual({ ok: true, id: created.id });
    expect(db.tables.cohort_bundle_price_groups.find((g) => g.id === created.id)?.name).toBe("Edited");
    await expect(deleteBundleGroup(db.client, "cohort", created.id)).resolves.toEqual({ ok: true });
    expect(db.tables.cohort_bundle_price_groups.some((g) => g.id === created.id)).toBe(false);
    expect(db.tables.cohort_bundle_price_plans).toHaveLength(1);
  });

  it("rejects a bad tier and a missing group", async () => {
    const db = bundleDbFixture();
    await expect(
      saveBundleGroup(db.client, "cohort", { ...group, tiers: [] }),
    ).resolves.toEqual({ ok: false, code: "bundle_tier_invalid" });
    await expect(deleteBundleGroup(db.client, "cohort", "missing")).resolves.toEqual({
      ok: false,
      code: "bundle_group_not_found",
    });
  });
});
