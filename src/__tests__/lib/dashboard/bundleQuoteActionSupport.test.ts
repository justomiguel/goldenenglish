/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

const assertAdmin = vi.fn();
const createAdminClient = vi.fn();
const findBundleRegistration = vi.fn();
const revalidateRegistrationInbox = vi.fn();

vi.mock("@/lib/dashboard/assertAdmin", () => ({ assertAdmin }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));
vi.mock("@/lib/billing/bundlePricing/server/findBundleRegistration", () => ({
  findBundleRegistration,
}));
vi.mock("@/lib/register/registrationIntakeActionSupport", () => ({
  revalidateRegistrationInbox,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerAuthzDenied: vi.fn() }));

const {
  requireBundleQuoteAdmin,
  requireBundleLead,
  revalidateBundleQuoteInbox,
} = await import("@/lib/dashboard/bundleQuoteActionSupport");

describe("bundleQuoteActionSupport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertAdmin.mockResolvedValue({ user: { id: "admin-1" } });
    createAdminClient.mockResolvedValue({} as SupabaseClient);
  });

  it("returns the admin client after a successful guard", async () => {
    const result = await requireBundleQuoteAdmin("test");
    expect(result).toMatchObject({ ok: true, actorId: "admin-1" });
  });

  // REGRESSION CHECK: A non-admin caller must fail closed with bundle_forbidden.
  it("fails closed when the session is not admin", async () => {
    assertAdmin.mockRejectedValue(new Error("no"));
    expect(await requireBundleQuoteAdmin("test")).toEqual({ ok: false, code: "bundle_forbidden" });
  });

  it("rejects a registration that is not a bundle lead", async () => {
    findBundleRegistration.mockResolvedValue(null);
    expect(await requireBundleLead({} as SupabaseClient, "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_missing",
    });
    findBundleRegistration.mockResolvedValue({ kind: "drop_in" });
    expect(await requireBundleLead({} as SupabaseClient, "reg-1")).toEqual({
      ok: false,
      code: "bundle_quote_missing",
    });
  });

  it("accepts a bundle marker", async () => {
    findBundleRegistration.mockResolvedValue({ kind: "bundle" });
    expect(await requireBundleLead({} as SupabaseClient, "reg-1")).toEqual({ ok: true });
    revalidateBundleQuoteInbox("es");
    expect(revalidateRegistrationInbox).toHaveBeenCalledWith("es");
  });
});
