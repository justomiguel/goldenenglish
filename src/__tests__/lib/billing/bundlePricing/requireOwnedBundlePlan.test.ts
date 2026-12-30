// REGRESSION CHECK: mutations refuse a cohort that does not own the plan.
import { describe, expect, it, vi } from "vitest";
import { requireOwnedBundlePlan } from "@/lib/billing/bundlePricing/server/requireOwnedBundlePlan";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/bundlePricing/server/loadBundlePlan")>();
  return { ...actual, loadBundlePlan: vi.fn(actual.loadBundlePlan) };
});

describe("requireOwnedBundlePlan", () => {
  it("returns the plan for the owning cohort", async () => {
    const db = bundleDbFixture();
    const result = await requireOwnedBundlePlan(db.client, "cohort", "test");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.plan.id).toBe("plan");
  });

  it("refuses another cohort", async () => {
    const db = bundleDbFixture();
    await expect(requireOwnedBundlePlan(db.client, "other-cohort", "test")).resolves.toEqual({
      ok: false,
      code: "bundle_not_available",
    });
  });

  it("returns quote_unavailable when the full plan is missing", async () => {
    const { loadBundlePlan } = await import("@/lib/billing/bundlePricing/server/loadBundlePlan");
    vi.mocked(loadBundlePlan).mockResolvedValueOnce(null);
    const db = bundleDbFixture();
    await expect(requireOwnedBundlePlan(db.client, "cohort", "test")).resolves.toEqual({
      ok: false,
      code: "bundle_quote_unavailable",
    });
  });
});
