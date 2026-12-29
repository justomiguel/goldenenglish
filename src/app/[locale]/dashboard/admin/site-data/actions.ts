"use server";

import { z } from "zod";
import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import {
  ADMIN_SESSION_FORBIDDEN,
  ADMIN_SESSION_UNAUTHORIZED,
} from "@/lib/dashboard/adminSessionErrors";
import { genericSiteContactPatch } from "@/lib/landing/genericSiteContactPatch";
import { parseSiteThemePropertyStrings } from "@/lib/cms/parseSiteThemePropertyStrings";
import { cleanThemeOverridesForPersistence } from "@/lib/cms/cleanThemeOverridesForPersistence";
import { loadProperties } from "@/lib/theme/themeParser";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import {
  logServerAuthzDenied,
  logServerException,
  logServerWarn,
  logSupabaseError,
} from "@/lib/logging/serverActionLog";
import {
  fetchSiteThemeById,
  revalidateSiteThemeSurfaces,
} from "../cms/siteThemeActionShared";

const schema = z.object({
  locale: z.string().min(2).max(5),
  themeId: z.string().uuid(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  whatsapp: z.string(),
  instagram: z.string(),
  facebook: z.string(),
  youtube: z.string(),
  tiktok: z.string(),
});

export type SaveSiteContactDataResult =
  | { ok: true }
  | {
      ok: false;
      code:
        | "email"
        | "phone"
        | "whatsapp"
        | "instagram"
        | "facebook"
        | "youtube"
        | "tiktok"
        | "name"
        | "unauthorized"
        | "forbidden"
        | "not_found"
        | "save_failed";
    };

export async function saveSiteContactDataAction(
  raw: unknown,
): Promise<SaveSiteContactDataResult> {
  let admin: Awaited<ReturnType<typeof assertAdmin>>;
  try {
    admin = await assertAdmin();
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message === ADMIN_SESSION_UNAUTHORIZED) {
      await logServerAuthzDenied("saveSiteContactData", { code: "unauthorized" });
      return { ok: false, code: "unauthorized" };
    }
    await logServerAuthzDenied("saveSiteContactData", {
      code: message === ADMIN_SESSION_FORBIDDEN ? "forbidden" : "forbidden",
    });
    return { ok: false, code: "forbidden" };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    await logServerWarn("saveSiteContactData", { code: "save_failed", reason: "invalid_input" });
    return { ok: false, code: "save_failed" };
  }

  const patch = genericSiteContactPatch(parsed.data);
  if (!patch.ok) {
    await logServerWarn("saveSiteContactData", { code: patch.errorCode });
    return { ok: false, code: patch.errorCode };
  }

  try {
    const existing = await fetchSiteThemeById(admin.supabase, parsed.data.themeId);
    if (!existing) {
      await logServerWarn("saveSiteContactData", {
        code: "not_found",
        themeId: parsed.data.themeId,
      });
      return { ok: false, code: "not_found" };
    }

    const next = { ...parseSiteThemePropertyStrings(existing.properties) };
    for (const [key, value] of Object.entries(patch.patch)) {
      const trimmed = value.trim();
      if (!trimmed) delete next[key];
      else next[key] = trimmed;
    }
    const cleaned = cleanThemeOverridesForPersistence(loadProperties(), next);
    const { error } = await admin.supabase
      .from("site_themes")
      .update({ properties: cleaned, updated_by: admin.user.id })
      .eq("id", parsed.data.themeId);
    if (error) {
      await logSupabaseError("saveSiteContactData", error, {
        themeId: parsed.data.themeId,
        code: "save_failed",
      });
      return { ok: false, code: "save_failed" };
    }

    await recordSystemAudit({
      action: "save_site_contact_data",
      resourceType: "site_theme",
      resourceId: parsed.data.themeId,
      payload: { keys: Object.keys(patch.patch) },
    });
    revalidateSiteThemeSurfaces(parsed.data.locale);
    return { ok: true };
  } catch (err) {
    await logServerException("saveSiteContactData", err, { code: "save_failed" });
    return { ok: false, code: "save_failed" };
  }
}
