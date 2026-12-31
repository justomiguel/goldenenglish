/** @vitest-environment node */
// Subject: createBoundInstituteAdminClient sends shared-schema reads to tenant_<slug>.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { createAdminClientFromCredentialsMock } = vi.hoisted(() => ({
  createAdminClientFromCredentialsMock: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", async () => {
  const actual = await vi.importActual<typeof import("@/lib/supabase/admin")>(
    "@/lib/supabase/admin",
  );
  return {
    ...actual,
    createAdminClientFromCredentials: (...args: unknown[]) =>
      createAdminClientFromCredentialsMock(...args),
  };
});

import { createBoundInstituteAdminClient } from "@/lib/supabase/createBoundInstituteAdminClient";

describe("createBoundInstituteAdminClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reads site_themes from the institute schema for a shared-schema tenant", () => {
    const seen: string[] = [];
    createAdminClientFromCredentialsMock.mockReturnValue({
      schema(name: string) {
        return {
          from(table: string) {
            seen.push(`${name}.${table}`);
            return `${name}.${table}`;
          },
          rpc(fn: string) {
            return fn;
          },
        };
      },
      from(table: string) {
        seen.push(`public.${table}`);
        return `public.${table}`;
      },
    });

    const client = createBoundInstituteAdminClient({
      supabaseUrl: "https://shared.supabase.co",
      supabaseServiceRoleKey: "srv",
      dataMode: "shared_schema",
      postgresSchema: "tenant_matiss",
    });

    expect(client.from("site_themes")).toBe("tenant_matiss.site_themes");
    expect(seen).toEqual(["tenant_matiss.site_themes"]);
  });

  it("keeps public reads for a project-mode tenant", () => {
    createAdminClientFromCredentialsMock.mockReturnValue({
      from(table: string) {
        return `public.${table}`;
      },
    });

    const client = createBoundInstituteAdminClient({
      supabaseUrl: "https://nago.supabase.co",
      supabaseServiceRoleKey: "srv",
      dataMode: "project",
      postgresSchema: "public",
    });

    expect(client.from("site_themes")).toBe("public.site_themes");
  });
});
