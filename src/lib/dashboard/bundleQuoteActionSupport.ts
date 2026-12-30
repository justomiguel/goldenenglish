import { z } from "zod";
import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import { logServerAuthzDenied } from "@/lib/logging/serverActionLog";
import { findBundleRegistration } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { revalidateRegistrationInbox } from "@/lib/register/registrationIntakeActionSupport";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";

export const bundleQuoteIdZ = z.string().uuid();
export const bundleQuoteLocaleZ = z.string().min(2).max(8);

export type BundleQuoteAdminOk = {
  ok: true;
  admin: SupabaseClient;
  actorId: string;
};

export async function requireBundleQuoteAdmin(
  scope: string,
): Promise<BundleQuoteAdminOk | { ok: false; code: string }> {
  try {
    const ctx = await assertAdmin();
    return { ok: true, admin: await createAdminClient(), actorId: ctx.user.id };
  } catch {
    logServerAuthzDenied(scope);
    return { ok: false, code: "bundle_forbidden" };
  }
}

export async function requireBundleLead(
  admin: SupabaseClient,
  registrationId: string,
): Promise<{ ok: true } | { ok: false; code: string }> {
  const marker = await findBundleRegistration(admin, registrationId);
  if (!marker || marker.kind !== "bundle") return { ok: false, code: "bundle_quote_missing" };
  return { ok: true };
}

export function revalidateBundleQuoteInbox(locale: string) {
  revalidateRegistrationInbox(locale);
}
