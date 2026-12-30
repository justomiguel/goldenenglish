/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const loadBundlePlanRef = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", () => ({
  loadBundlePlanRef,
}));

const {
  registrationBundlePlanExists,
  registrationBundlePlanCohortId,
} = await import("@/lib/dashboard/registrationBundlePlanExists");

const client = {} as SupabaseClient;

describe("registrationBundlePlanExists", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadBundlePlanRef.mockResolvedValue(null);
  });

  // REGRESSION CHECK: A crude mock or a missing table must look like no plan.
  it("returns false when the lookup finds no plan", async () => {
    expect(await registrationBundlePlanExists(client)).toBe(false);
    expect(await registrationBundlePlanCohortId(client)).toBeNull();
  });

  it("returns true and the cohort when the plan is active", async () => {
    loadBundlePlanRef.mockResolvedValue({ id: "plan-1", cohortId: "cohort-1", isActive: true });
    expect(await registrationBundlePlanExists(client)).toBe(true);
    expect(await registrationBundlePlanCohortId(client)).toBe("cohort-1");
  });

  it("still finds an inactive plan", async () => {
    loadBundlePlanRef.mockResolvedValue({ id: "plan-1", cohortId: "cohort-1", isActive: false });
    expect(await registrationBundlePlanExists(client)).toBe(true);
    expect(await registrationBundlePlanCohortId(client)).toBe("cohort-1");
  });

  it("returns false when the lookup throws", async () => {
    loadBundlePlanRef.mockRejectedValue(new Error("boom"));
    expect(await registrationBundlePlanExists(client)).toBe(false);
    expect(await registrationBundlePlanCohortId(client)).toBeNull();
  });
});
