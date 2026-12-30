import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BundleDbFailure,
  allBundleRows,
  bundleCount,
  bundleDbFail,
  bundleFail,
  bundleRows,
  bundleToday,
} from "@/lib/billing/bundlePricing/server/bundleDb";

// REGRESSION CHECK: a failed read must throw. Shared screens treat a missing plan as no plan.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

describe("bundleDb", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns rows or throws BundleDbFailure", async () => {
    await expect(bundleRows(Promise.resolve({ data: [{ id: "a" }], error: null }))).resolves.toEqual([{ id: "a" }]);
    await expect(bundleRows(Promise.resolve({ data: null, error: null }))).resolves.toEqual([]);
    await expect(bundleRows(Promise.resolve({ data: { id: "a" }, error: null }))).resolves.toEqual([]);
    await expect(bundleRows(Promise.resolve({ data: null, error: { message: "nope" } }))).rejects.toBeInstanceOf(
      BundleDbFailure,
    );
    expect(new BundleDbFailure({}).message).toBe("bundle_db_error");
  });

  it("returns a count or throws", async () => {
    await expect(bundleCount(Promise.resolve({ count: 3, error: null }))).resolves.toBe(3);
    await expect(bundleCount(Promise.resolve({ count: null, error: null }))).resolves.toBe(0);
    await expect(bundleCount(Promise.resolve({ count: 1, error: { message: "x" } }))).rejects.toBeInstanceOf(
      BundleDbFailure,
    );
  });

  it("walks pages until a short page", async () => {
    const pages: Record<number, unknown[]> = {
      0: Array.from({ length: 1000 }, (_, i) => ({ i })),
      1000: [{ i: 1000 }],
    };
    const rows = await allBundleRows(async (from) => ({ data: pages[from] ?? [], error: null }));
    expect(rows).toHaveLength(1001);
  });

  it("returns a failure after logging", async () => {
    await expect(bundleFail("scope", "bundle_save_failed", { id: "1" })).resolves.toEqual({
      ok: false,
      code: "bundle_save_failed",
    });
    await expect(
      bundleDbFail("scope", new BundleDbFailure({ message: "bundle_cohort_mix" }), "bundle_save_failed"),
    ).resolves.toEqual({ ok: false, code: "bundle_cohort_mix" });
    await expect(bundleDbFail("scope", new Error("plain"), "bundle_save_failed")).resolves.toEqual({
      ok: false,
      code: "bundle_save_failed",
    });
    await expect(bundleDbFail("scope", "raw", "bundle_quote_unavailable")).resolves.toEqual({
      ok: false,
      code: "bundle_quote_unavailable",
    });
  });

  it("resolves today in the institute time zone", () => {
    expect(bundleToday()).toBe("2026-12-30");
    expect(bundleToday(new Date("2026-12-30T02:00:00Z"))).toBe("2026-12-29");
  });
});
