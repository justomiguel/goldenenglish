import type { SupabaseClient } from "@supabase/supabase-js";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import {
  finishPaidBundleSections,
  settlePaidBundleLead,
} from "@/lib/register/bundleAdminRegistration";
import type { PaymentMethod } from "@/lib/billing/paymentMethod";
import { amountsMatchForCurrency } from "@/lib/billing/upsertApprovedMonthlyPaymentSupport";

export type BundleStaffPaymentResult =
  | { kind: "legacy" }
  | { ok: true; studentId: string }
  | { ok: false; code: string };

export function isLegacyBundleStaffPayment(
  result: BundleStaffPaymentResult,
): result is { kind: "legacy" } {
  return "kind" in result;
}

/** Settles a bundle lead for the quoted amount. A missing marker keeps the legacy path. */
export async function applyBundleStaffPayment(input: {
  admin: SupabaseClient;
  registrationId: string;
  locale: string;
  snapshot: unknown;
  method: PaymentMethod;
  amount?: number;
  paidOn?: string;
  actorId?: string;
}): Promise<BundleStaffPaymentResult> {
  if (!readBundleMarker(input.snapshot)) return { kind: "legacy" };
  const quote = await loadBundleQuote(input.admin, input.registrationId).catch(() => null);
  if (!quote) return { ok: false, code: "bundle_quote_missing" };
  if (quote.status !== "priced") return { ok: false, code: "bundle_review_pending" };
  if (
    input.amount != null &&
    quote.amountDue > 0 &&
    !amountsMatchForCurrency(quote.amountDue, input.amount, quote.currency)
  ) {
    return { ok: false, code: "bundle_amount_invalid" };
  }
  const settled =
    quote.amountDue > 0
      ? await settlePaidBundleLead({
          admin: input.admin,
          registrationId: input.registrationId,
          locale: input.locale,
          method: input.method,
          paidOn: input.paidOn,
          actorId: input.actorId,
        })
      : await finishPaidBundleSections({
          admin: input.admin,
          registrationId: input.registrationId,
          locale: input.locale,
          actorId: input.actorId,
        });
  return settled.ok
    ? { ok: true, studentId: settled.studentId }
    : { ok: false, code: settled.code };
}
