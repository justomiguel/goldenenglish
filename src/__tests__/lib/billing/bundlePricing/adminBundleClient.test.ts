// REGRESSION CHECK: a non-admin session cannot open the bundle admin client.
import { describe, expect, it, vi } from "vitest";
import { adminBundleClient } from "@/lib/billing/bundlePricing/server/adminBundleClient";
import { ADMIN_SESSION_FORBIDDEN } from "@/lib/dashboard/adminSessionErrors";

const assertAdmin = vi.fn();
const createAdminClient = vi.fn();
vi.mock("@/lib/dashboard/assertAdmin", () => ({ assertAdmin: () => assertAdmin() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => createAdminClient() }));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerAuthzDenied: vi.fn() }));

describe("adminBundleClient", () => {
  it("returns the admin client for an admin session", async () => {
    const admin = { from: vi.fn() };
    assertAdmin.mockResolvedValueOnce({ user: { id: "admin-1" } });
    createAdminClient.mockResolvedValueOnce(admin);
    await expect(adminBundleClient("test")).resolves.toEqual({
      ok: true,
      admin,
      actorId: "admin-1",
    });
  });

  it("returns bundle_forbidden when the session is not admin", async () => {
    assertAdmin.mockRejectedValueOnce(new Error(ADMIN_SESSION_FORBIDDEN));
    await expect(adminBundleClient("test")).resolves.toEqual({
      ok: false,
      code: "bundle_forbidden",
    });
  });
});
