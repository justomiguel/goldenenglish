/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DROP_IN_KEEP_OR } from "@/lib/register/registrationDropInInbox";

const registrationBundlePlanExists = vi.fn();

vi.mock("@/lib/dashboard/registrationBundlePlanExists", () => ({
  registrationBundlePlanExists,
  registrationBundlePlanCohortId: vi.fn(),
}));

const { loadPaginatedRegistrations } = await import(
  "@/lib/dashboard/loadPaginatedRegistrations"
);

function makeSupabase() {
  const calls = { or: [] as unknown[][] };
  const chain: Record<string, unknown> = {
    select: vi.fn(() => chain),
    neq: vi.fn(() => chain),
    or: vi.fn((...args: unknown[]) => {
      calls.or.push(args);
      return chain;
    }),
    eq: vi.fn(() => chain),
    is: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
    order: vi.fn(() => chain),
    in: vi.fn(() => Promise.resolve({ data: [], error: null })),
    range: vi.fn(() => Promise.resolve({ data: [], error: null, count: 0 })),
    then: (resolve: (v: unknown) => unknown) =>
      resolve({ data: [], error: null, count: 0 }),
  };
  return {
    supabase: {
      from: vi.fn(() => chain),
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
    } as never,
    calls,
  };
}

describe("loadPaginatedRegistrations drop-in filter", () => {
  beforeEach(() => {
    registrationBundlePlanExists.mockReset();
  });

  it("keeps the list query unchanged when no plan is active", async () => {
    registrationBundlePlanExists.mockResolvedValue(false);
    const { supabase, calls } = makeSupabase();
    await loadPaginatedRegistrations(supabase, {});
    expect(calls.or.some((c) => String(c[0]) === DROP_IN_KEEP_OR)).toBe(false);
  });

  // REGRESSION CHECK: A drop-in must leave the inbox list when a plan is active.
  it("excludes drop-ins and keeps a null intent when a plan is active", async () => {
    registrationBundlePlanExists.mockResolvedValue(true);
    const { supabase, calls } = makeSupabase();
    await loadPaginatedRegistrations(supabase, {});
    expect(calls.or.some((c) => String(c[0]) === DROP_IN_KEEP_OR)).toBe(true);
    expect(DROP_IN_KEEP_OR).toContain("intent.is.null");
  });
});
