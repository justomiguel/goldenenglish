import type { SupabaseClient } from "@supabase/supabase-js";
import { assertAdmin } from "@/lib/dashboard/assertAdmin";
import {
  ADMIN_SESSION_FORBIDDEN,
  ADMIN_SESSION_UNAUTHORIZED,
} from "@/lib/dashboard/adminSessionErrors";
import { createAdminClient } from "@/lib/supabase/admin";
import { logServerAuthzDenied } from "@/lib/logging/serverActionLog";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";

export async function adminBundleClient(
  scope: string,
): Promise<{ ok: true; admin: SupabaseClient; actorId: string } | BundleFailure> {
  try {
    const { user } = await assertAdmin();
    return { ok: true, admin: await createAdminClient(), actorId: user.id };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message === ADMIN_SESSION_UNAUTHORIZED || message === ADMIN_SESSION_FORBIDDEN) {
      await logServerAuthzDenied(scope, { code: "bundle_forbidden" });
    }
    return { ok: false, code: "bundle_forbidden" };
  }
}
