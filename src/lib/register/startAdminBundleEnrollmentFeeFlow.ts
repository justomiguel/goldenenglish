import type { SupabaseClient } from "@supabase/supabase-js";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { touchesBundleCohort } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { requoteBundlePaySections } from "@/lib/billing/bundlePricing/server/requoteBundlePaySections";
import { finishPaidBundleSections } from "@/lib/register/bundleAdminRegistration";

export type BundleFeeFlowResult =
  | { kind: "legacy" }
  | { ok: true }
  | { ok: false; code: string };

export function isLegacyBundleFeeFlow(
  result: BundleFeeFlowResult,
): result is { kind: "legacy" } {
  return "kind" in result;
}

async function bundleTouches(admin: SupabaseClient, sectionIds: string[]): Promise<boolean> {
  try {
    return await touchesBundleCohort(admin, sectionIds);
  } catch {
    return false;
  }
}

/** Starts the bundle pay flow. A missing plan keeps the legacy fee flow. */
export async function startAdminBundleEnrollmentFeeFlow(input: {
  admin: SupabaseClient;
  locale: string;
  registrationId: string;
  snapshot: unknown;
  feeCaptured: boolean;
  sectionIds: string[];
}): Promise<BundleFeeFlowResult> {
  const marker = readBundleMarker(input.snapshot);
  const bundle = Boolean(marker) || (await bundleTouches(input.admin, input.sectionIds));
  if (!bundle) return { kind: "legacy" };
  if (input.feeCaptured) return { ok: false, code: "bundle_already_paid" };
  if (marker?.kind === "drop_in") {
    const fresh = await requoteBundlePaySections({
      admin: input.admin,
      registrationId: input.registrationId,
      locale: input.locale,
      mail: true,
    });
    if (!fresh.ok) return fresh;
    if (fresh.quote.status !== "priced") return { ok: false, code: "bundle_review_pending" };
    if (!(fresh.quote.amountDue > 0)) return { ok: false, code: "no_amount" };
    return { ok: true };
  }
  const fresh = await requoteBundlePaySections({
    admin: input.admin,
    registrationId: input.registrationId,
    sectionIds: input.sectionIds,
    locale: input.locale,
    mail: true,
  });
  if (!fresh.ok) return fresh;
  if (fresh.quote.status !== "priced") return { ok: false, code: "bundle_review_pending" };
  if (!(fresh.quote.amountDue > 0)) {
    const settled = await finishPaidBundleSections({
      admin: input.admin,
      registrationId: input.registrationId,
      locale: input.locale,
    });
    return settled.ok ? { ok: true } : { ok: false, code: settled.code };
  }
  const { error } = await input.admin
    .from("registrations")
    .update({ enrollment_fee_mail_sent_at: new Date().toISOString() })
    .eq("id", input.registrationId);
  if (error) {
    logSupabaseClientError("startAdminBundleEnrollmentFeeFlow:sent", error, {
      registrationId: input.registrationId,
    });
    return { ok: false, code: "save_failed" };
  }
  void recordSystemAudit({
    action: "registration_enrollment_fee_flow_started",
    resourceType: "registration",
    resourceId: input.registrationId,
    payload: { section_ids: input.sectionIds, bundle: true },
  });
  return { ok: true };
}
