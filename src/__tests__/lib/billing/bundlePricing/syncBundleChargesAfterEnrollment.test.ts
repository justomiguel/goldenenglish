/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
  syncBundleCharges: vi.fn(),
  logServerException: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: mocks.syncBundleCharges,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerException: mocks.logServerException }));

import { syncBundleChargesAfterEnrollment } from "@/lib/billing/bundlePricing/server/syncBundleChargesAfterEnrollment";

// REGRESSION CHECK: a failed sync must not fail the enrollment mutation.

describe("syncBundleChargesAfterEnrollment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does nothing for an empty id list", async () => {
    await syncBundleChargesAfterEnrollment(["", "  "]);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("syncs unique student ids", async () => {
    const admin = { from: vi.fn() };
    mocks.createAdminClient.mockResolvedValue(admin);
    mocks.syncBundleCharges.mockResolvedValue(true);
    await syncBundleChargesAfterEnrollment(["stu", "stu"]);
    expect(mocks.syncBundleCharges).toHaveBeenCalledWith(admin, ["stu"]);
  });

  it("logs and swallows a client or sync failure", async () => {
    mocks.createAdminClient.mockRejectedValue(new Error("no key"));
    await expect(syncBundleChargesAfterEnrollment(["stu"])).resolves.toBeUndefined();
    expect(mocks.logServerException).toHaveBeenCalled();
  });
});
