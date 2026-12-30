// REGRESSION CHECK: the fees panel shows a group only for the plan cohort.
import { describe, expect, it, vi } from "vitest";
import { loadSectionBundleGroup } from "@/lib/billing/bundlePricing/server/loadSectionBundleGroup";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

describe("loadSectionBundleGroup", () => {
  it("returns the group of a plan-cohort section", async () => {
    const db = bundleDbFixture();
    await expect(loadSectionBundleGroup(db.client, "cohort", "w1")).resolves.toEqual({
      groupId: "workshops",
      groupName: "Talleres",
    });
  });

  it("returns a null group name when the section has no group", async () => {
    const db = bundleDbFixture();
    db.tables.cohort_bundle_price_sections = db.tables.cohort_bundle_price_sections.map((row) =>
      row.section_id === "w1" ? { ...row, group_id: null } : row,
    );
    await expect(loadSectionBundleGroup(db.client, "cohort", "w1")).resolves.toEqual({
      groupId: null,
      groupName: null,
    });
  });

  it("returns null for another cohort or a missing plan", async () => {
    const db = bundleDbFixture();
    await expect(loadSectionBundleGroup(db.client, "other-cohort", "other")).resolves.toBeNull();
    const empty = fakeBundleDb();
    empty.errors.cohort_bundle_price_plans = { message: "missing", code: "42P01" };
    await expect(loadSectionBundleGroup(empty.client, "cohort", "w1")).resolves.toBeNull();
  });

  it("returns null when a read fails", async () => {
    const db = bundleDbFixture();
    db.errors.cohort_bundle_price_sections = { message: "boom" };
    await expect(loadSectionBundleGroup(db.client, "cohort", "w1")).resolves.toBeNull();
  });
});
