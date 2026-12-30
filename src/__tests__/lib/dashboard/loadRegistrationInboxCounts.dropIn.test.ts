/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { loadRegistrationInboxCounts } from "@/lib/dashboard/loadRegistrationInboxCounts";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@/lib/register/markRegistrationRowsEnrollmentFee", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/register/markRegistrationRowsEnrollmentFee")>();
  return { ...actual, loadAllChargingSectionIds: vi.fn(async () => []) };
});
vi.mock("@/lib/register/loadOpenCohortEnrollmentDefault", () => ({
  loadOpenCohortEnrollmentDefault: vi.fn(async () => null),
}));

function client(plan: unknown, rows: unknown[]) {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  chain.select = vi.fn(self);
  chain.neq = vi.fn(self);
  chain.limit = vi.fn(() => Promise.resolve({ data: plan, error: null }));
  chain.range = vi.fn(() => Promise.resolve({ data: rows, error: null }));
  chain.in = vi.fn(() => Promise.resolve({ data: [], error: null }));
  chain.eq = vi.fn(self);
  return { from: vi.fn(() => chain) } as unknown as SupabaseClient;
}

describe("loadRegistrationInboxCounts drop-in exclusion", () => {
  // REGRESSION CHECK: A drop-in must leave the inbox counts when a plan is active.
  it("drops a drop-in row and keeps a null intent when a plan is active", async () => {
    const counts = await loadRegistrationInboxCounts(
      client([{ id: "p1", cohort_id: "c1", is_active: true }], [
        { status: "new", fee_snapshot: { total: 0 }, intent: "drop_in" },
        { status: "new", fee_snapshot: { total: 0 }, intent: null },
      ]),
    );
    expect(counts.inbox.registered).toBe(1);
  });

  it("keeps a drop-in row when no plan exists", async () => {
    const counts = await loadRegistrationInboxCounts(
      client([], [{ status: "new", fee_snapshot: { total: 0 }, intent: "drop_in" }]),
    );
    expect(counts.inbox.registered).toBe(1);
  });
});
