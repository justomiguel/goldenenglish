import type { SupabaseClient } from "@supabase/supabase-js";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { findBundleRegistration, touchesBundleCohort } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { revertBundleCapture } from "@/lib/billing/bundlePricing/server/captureBundleRegistration";
import { settleBundleRegistration } from "@/lib/billing/bundlePricing/server/settleBundleRegistration";
import type { PaymentMethod } from "@/lib/billing/paymentMethod";

export function bundleAcceptCode(result: { ok: false; code?: string }): string {
  return result.code ?? "accept_failed";
}

export async function bundleMarkerOnLead(
  admin: SupabaseClient,
  registrationId: string,
  snapshot?: unknown,
) {
  const fromSnap = readBundleMarker(snapshot);
  if (fromSnap) return fromSnap;
  return findBundleRegistration(admin, registrationId);
}

export async function settlePaidBundleLead(input: {
  admin: SupabaseClient;
  registrationId: string;
  locale: string;
  method: PaymentMethod;
  paidOn?: string;
  actorId?: string;
}) {
  return settleBundleRegistration({
    admin: input.admin,
    registrationId: input.registrationId,
    locale: input.locale,
    payment: { method: input.method, paidOn: input.paidOn },
    actorId: input.actorId,
  });
}

export async function finishPaidBundleSections(input: {
  admin: SupabaseClient;
  registrationId: string;
  locale: string;
  actorId?: string;
}) {
  return settleBundleRegistration({
    admin: input.admin,
    registrationId: input.registrationId,
    locale: input.locale,
    actorId: input.actorId,
  });
}

export function isLegacyBundleRevert(
  result: { kind: "legacy" } | { ok: true } | { ok: false; code: string },
): result is { kind: "legacy" } {
  return "kind" in result;
}

export async function revertCapturedBundleIfNeeded(input: {
  admin: SupabaseClient;
  registrationId: string;
  actorId: string;
  snapshot?: unknown;
  feeCaptured?: boolean;
}): Promise<{ kind: "legacy" } | { ok: true } | { ok: false; code: string }> {
  const marker = await bundleMarkerOnLead(input.admin, input.registrationId, input.snapshot);
  if (!marker) return { kind: "legacy" };
  if (marker.kind === "drop_in") return { ok: false, code: "bundle_not_available" };
  const quote = await loadBundleQuote(input.admin, input.registrationId).catch(() => null);
  if (!quote?.capturedAt && input.feeCaptured !== true) return { kind: "legacy" };
  const reverted = await revertBundleCapture(input.admin, input.registrationId, input.actorId);
  return reverted.ok ? { ok: true } : reverted;
}

export async function rejectTrialIntoBundleCohort(
  admin: SupabaseClient,
  sectionIds: string[],
): Promise<boolean> {
  try {
    return await touchesBundleCohort(admin, sectionIds);
  } catch {
    return false;
  }
}
