// REGRESSION CHECK: a plan edit always asks the charge sync to cover every student.
import { describe, expect, it, vi } from "vitest";
import { afterBundlePlanChange } from "@/lib/billing/bundlePricing/server/afterBundlePlanChange";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

const sync = vi.fn(async () => true);
vi.mock("@/lib/billing/bundlePricing/server/syncBundleCharges", () => ({
  syncBundleCharges: (...args: unknown[]) => sync(...args),
}));

describe("afterBundlePlanChange", () => {
  it("syncs every student", async () => {
    const db = fakeBundleDb();
    await afterBundlePlanChange(db.client);
    expect(sync).toHaveBeenCalledWith(db.client, null);
  });
});
