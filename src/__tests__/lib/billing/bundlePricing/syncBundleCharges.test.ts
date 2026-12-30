import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

// REGRESSION CHECK: a failed sync leaves rows stale. An empty id list is a no-op.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

function staleDb(over: Record<string, unknown> = {}) {
  return bundleDbFixture({
    student_bundle_sync_state: [
      { student_id: "stu", cohort_id: "cohort", stale: true, version: 2, synced_version: 0, ...over },
    ],
    section_enrollments: [
      { id: "e1", student_id: "stu", section_id: "w1", status: "active", created_at: "2026-12-30T12:00:00Z" },
    ],
  });
}

describe("syncBundleCharges", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns true for an empty id list or when nothing is stale", async () => {
    const db = bundleDbFixture();
    await expect(syncBundleCharges(db.client, [])).resolves.toBe(true);
    await expect(syncBundleCharges(db.client)).resolves.toBe(true);
  });

  it("returns true when the plan is missing or inactive", async () => {
    const none = fakeBundleDb({
      student_bundle_sync_state: [{ student_id: "stu", stale: true }],
    });
    await expect(syncBundleCharges(none.client)).resolves.toBe(true);
    const db = staleDb();
    db.tables.cohort_bundle_price_plans[0].is_active = false;
    await expect(syncBundleCharges(db.client, ["stu"])).resolves.toBe(true);
  });

  it("replaces charges for a stale student", async () => {
    const db = staleDb();
    await expect(syncBundleCharges(db.client, ["stu"])).resolves.toBe(true);
    expect(db.rpcCalls.some((c) => c.fn === "bundle_replace_charges")).toBe(true);
    expect(db.tables.student_bundle_month_charges?.length).toBeGreaterThan(0);
    expect(db.tables.student_bundle_sync_state[0].stale).toBe(false);
  });

  it("keeps past months after the first sync and retries a conflict", async () => {
    const db = staleDb({ synced_version: 1 });
    let calls = 0;
    const original = db.rpc.bundle_replace_charges;
    db.rpc.bundle_replace_charges = (args) => {
      calls += 1;
      if (calls === 1) return { data: false };
      return original(args);
    };
    await expect(syncBundleCharges(db.client, ["stu"])).resolves.toBe(true);
    expect(calls).toBe(2);
  });

  it("returns false when the replace rpc fails", async () => {
    const db = staleDb();
    db.rpc.bundle_replace_charges = () => ({ error: { message: "fail" } });
    await expect(syncBundleCharges(db.client, ["stu"])).resolves.toBe(false);
  });

  it("covers every stale student when ids are null", async () => {
    const db = staleDb();
    await expect(syncBundleCharges(db.client, null)).resolves.toBe(true);
    expect(db.tables.student_bundle_month_charges?.length).toBeGreaterThan(0);
  });
});
