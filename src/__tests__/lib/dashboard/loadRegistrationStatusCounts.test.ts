import { describe, expect, it, vi } from "vitest";
import {
  loadRegistrationEnrolledCount,
  loadRegistrationStatusCounts,
} from "@/lib/dashboard/loadRegistrationStatusCounts";
import type { SupabaseClient } from "@supabase/supabase-js";

function clientReturning(data: unknown, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
}

describe("loadRegistrationStatusCounts", () => {
  it("passes the active search so the chips count the same rows the list shows", async () => {
    const { client, rpc } = clientReturning([{ total: 7, new_count: 5, contacted_count: 2 }]);

    const counts = await loadRegistrationStatusCounts(client, "ana");

    expect(rpc).toHaveBeenCalledWith("registrations_admin_list_aggregates", { p_query: "ana" });
    expect(counts).toEqual({ total: 7, new: 5, contacted: 2 });
  });

  it("reads a single object as well as a one-row array", async () => {
    const { client } = clientReturning({ total: 3, new_count: 1, contacted_count: 2 });

    expect(await loadRegistrationStatusCounts(client, "")).toEqual({
      total: 3,
      new: 1,
      contacted: 2,
    });
  });

  it("falls back to zeros when the RPC fails, so the page still renders", async () => {
    const { client } = clientReturning(null, { message: "boom" });

    expect(await loadRegistrationStatusCounts(client, "")).toEqual({
      total: 0,
      new: 0,
      contacted: 0,
    });
  });

  it("falls back to zeros when the RPC returns no rows", async () => {
    const { client } = clientReturning([]);

    expect(await loadRegistrationStatusCounts(client, "")).toEqual({
      total: 0,
      new: 0,
      contacted: 0,
    });
  });
});

describe("loadRegistrationEnrolledCount", () => {
  function enrolledClient(plan: unknown, count: number) {
    const calls: string[] = [];
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = vi.fn(self);
    chain.eq = vi.fn(self);
    chain.limit = vi.fn(() => Promise.resolve({ data: plan, error: null }));
    chain.or = vi.fn((filters: string) => {
      calls.push(filters);
      return Promise.resolve({ count, error: null });
    });
    chain.then = (onfulfilled: (value: { count: number; error: null }) => unknown) =>
      Promise.resolve({ count, error: null }).then(onfulfilled);
    return { client: { from: vi.fn(() => chain) } as unknown as SupabaseClient, calls };
  }

  // REGRESSION CHECK: Enrolled drop-ins leave the header count only when a plan is active.
  it("keeps null intent and drops drop-in when a plan is active", async () => {
    const { client, calls } = enrolledClient(
      [{ id: "p1", cohort_id: "c1", is_active: true }],
      4,
    );
    expect(await loadRegistrationEnrolledCount(client)).toBe(4);
    expect(calls[0]).toContain("intent.is.null");
    expect(calls[0]).toContain("intent.neq.drop_in");
  });

  it("does not filter intent when no plan exists", async () => {
    const { client, calls } = enrolledClient([], 2);
    expect(await loadRegistrationEnrolledCount(client)).toBe(2);
    expect(calls).toEqual([]);
  });
});
