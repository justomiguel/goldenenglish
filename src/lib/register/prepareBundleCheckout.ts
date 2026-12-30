import type { SupabaseClient } from "@supabase/supabase-js";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { requoteBundleRegistration } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { registrationIsActionable } from "@/lib/register/registrationIsActionable";
import {
  requestedSectionIdsFromLead,
  type RegistrationPayLead,
} from "@/lib/register/loadRegistrationPayLeadByToken";
import type { BundleQuote } from "@/types/bundlePricing";

export function checkoutChargeFromPrepared(
  lead: RegistrationPayLead,
  prepared: Extract<PrepareBundleCheckoutResult, { ok: true }>,
): { amount: number; currency: string; sectionIds: string[] } {
  if (prepared.kind === "bundle") {
    return {
      amount: prepared.amountDue,
      currency: prepared.currency,
      // `lines` holds only new sections. `sectionIds` also holds current enrollments.
      sectionIds: prepared.quote.kind === "drop_in" ? [] : prepared.quote.lines.map((l) => l.sectionId),
    };
  }
  return {
    amount: lead.snapshotTotal,
    currency: lead.snapshotCurrency,
    sectionIds: requestedSectionIdsFromLead(lead),
  };
}

export type PrepareBundleCheckoutResult =
  | { ok: true; kind: "legacy" }
  | { ok: true; kind: "bundle"; amountDue: number; currency: string; quote: BundleQuote }
  | { ok: false; code: BundleErrorCode | "no_amount" };

const SCOPE = "bundle.checkout";

async function checkDropInBooking(admin: SupabaseClient, registrationId: string) {
  try {
    const [row] = await bundleRows(
      admin.from("drop_in_bookings").select("status").eq("registration_id", registrationId),
    );
    return row?.status === "pending_payment" ? null : bundleFail(SCOPE, "drop_in_status_invalid", { registrationId });
  } catch (err) {
    return bundleDbFail(SCOPE, err, "bundle_quote_unavailable", { registrationId });
  }
}

/**
 * Requotes a bundle lead before checkout.
 * A missing marker keeps the legacy path. A known bundle fails closed.
 */
export async function prepareBundleCheckout(
  admin: SupabaseClient,
  lead: RegistrationPayLead,
): Promise<PrepareBundleCheckoutResult> {
  const marker = readBundleMarker(lead.feeSnapshot);
  if (!marker) return { ok: true, kind: "legacy" };
  if (!registrationIsActionable(lead.status)) {
    return bundleFail(SCOPE, "bundle_registration_closed", { registrationId: lead.id });
  }
  if (marker.kind === "drop_in") {
    const refused = await checkDropInBooking(admin, lead.id);
    if (refused) return refused;
  }
  const change =
    marker.kind !== "drop_in" && marker.status === "unquoted"
      ? { sectionIds: requestedSectionIdsFromLead(lead) }
      : {};
  const fresh = await requoteBundleRegistration(admin, lead.id, change);
  if (!fresh.ok) return fresh;
  if (fresh.changed) return bundleFail(SCOPE, "bundle_quote_changed", { registrationId: lead.id });
  if (fresh.quote.status !== "priced") return bundleFail(SCOPE, "bundle_review_pending", { registrationId: lead.id });
  if (!(fresh.quote.amountDue > 0)) return { ok: false, code: "no_amount" };
  return {
    ok: true,
    kind: "bundle",
    amountDue: fresh.quote.amountDue,
    currency: fresh.quote.currency,
    quote: fresh.quote,
  };
}
