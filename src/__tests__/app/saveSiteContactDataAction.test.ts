/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_SESSION_FORBIDDEN, ADMIN_SESSION_UNAUTHORIZED } from "@/lib/dashboard/adminSessionErrors";

const {
  mockAssertAdmin,
  recordSystemAudit,
  revalidatePath,
  updateTag,
  loadProperties,
  logServerWarn,
  logServerAuthzDenied,
} = vi.hoisted(() => ({
  mockAssertAdmin: vi.fn(),
  recordSystemAudit: vi.fn().mockResolvedValue({ ok: true }),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
  loadProperties: vi.fn(),
  logServerWarn: vi.fn(),
  logServerAuthzDenied: vi.fn(),
}));

vi.mock("@/lib/dashboard/assertAdmin", () => ({
  assertAdmin: () => mockAssertAdmin(),
}));

vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => null }),
}));

vi.mock("next/cache", () => ({
  revalidatePath,
  updateTag,
}));

vi.mock("@/lib/theme/themeParser", () => ({
  loadProperties: () => loadProperties(),
}));

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn,
  logServerAuthzDenied,
  logSupabaseError: vi.fn(),
  logServerException: vi.fn(),
}));

import { saveSiteContactDataAction } from "@/app/[locale]/dashboard/admin/site-data/actions";

const VALID_ID = "00000000-0000-4000-8000-000000000001";

function makeSupabase(row: Record<string, unknown> | null) {
  const fetchMaybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
  const fetchEq = vi.fn().mockReturnValue({ maybeSingle: fetchMaybeSingle });
  const fetchSelect = vi.fn().mockReturnValue({ eq: fetchEq });
  const updateEq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const from = vi.fn(() => ({ select: fetchSelect, update }));
  return { from, update, updateEq };
}

const validInput = {
  locale: "es",
  themeId: VALID_ID,
  name: "Club Sur",
  email: "club@example.com",
  phone: "+56 9 1111 2222",
  address: "Calle 1",
  whatsapp: "+56 9 1111 2222",
  instagram: "@club",
  facebook: "@club.sur",
  youtube: "@club.sur",
  tiktok: "@club.sur",
};

describe("saveSiteContactDataAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadProperties.mockReturnValue({});
  });

  it("returns unauthorized when the session is missing", async () => {
    mockAssertAdmin.mockRejectedValue(new Error(ADMIN_SESSION_UNAUTHORIZED));
    await expect(saveSiteContactDataAction(validInput)).resolves.toEqual({
      ok: false,
      code: "unauthorized",
    });
  });

  it("returns forbidden when the session is not admin", async () => {
    mockAssertAdmin.mockRejectedValue(new Error(ADMIN_SESSION_FORBIDDEN));
    await expect(saveSiteContactDataAction(validInput)).resolves.toEqual({
      ok: false,
      code: "forbidden",
    });
  });

  it("returns youtube when the YouTube value is invalid", async () => {
    mockAssertAdmin.mockResolvedValue({ supabase: { from: vi.fn() }, user: { id: "u" } });
    await expect(
      saveSiteContactDataAction({ ...validInput, youtube: "bad handle!!" }),
    ).resolves.toEqual({ ok: false, code: "youtube" });
  });

  it("returns not_found when the theme row is missing", async () => {
    const { from } = makeSupabase(null);
    mockAssertAdmin.mockResolvedValue({ supabase: { from }, user: { id: "u" } });
    await expect(saveSiteContactDataAction(validInput)).resolves.toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("saves the patch and records an audit row", async () => {
    const { from, update } = makeSupabase({
      id: VALID_ID,
      properties: { "app.name": "Old" },
    });
    mockAssertAdmin.mockResolvedValue({ supabase: { from }, user: { id: "u" } });
    await expect(saveSiteContactDataAction(validInput)).resolves.toEqual({ ok: true });
    expect(update).toHaveBeenCalled();
    expect(recordSystemAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "save_site_contact_data",
        resourceType: "site_theme",
        resourceId: VALID_ID,
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/es/dashboard/admin/site-data");
  });
});
