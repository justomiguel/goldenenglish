import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleAcceptFailure, BundleAcceptSuccess } from "@/lib/billing/bundlePricing/server/acceptBundleLead";
import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { bundleDbFail, bundleFail, bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { acceptRegistrationLead } from "@/lib/register/acceptRegistrationLead";
import { bundleAcceptFailureCode } from "@/lib/register/bundleAcceptFailureCode";
import type { PaymentMethod } from "@/lib/billing/paymentMethod";

/**
 * Confirms a bundle registration for the exact quoted amount.
 * Without `payment`, it uses the payment already marked or accepts a quote with nothing due.
 */
export async function settleBundleRegistration(input: {
  admin: SupabaseClient;
  registrationId: string;
  locale: string;
  payment?: { method: PaymentMethod; paidOn?: string } | null;
  actorId?: string | null;
}): Promise<BundleAcceptSuccess | (Omit<BundleAcceptFailure, "code"> & { code: string })> {
  const { admin, registrationId, locale, payment } = input;
  const dict = await getDictionary(locale);
  const scope = "bundle.settle";
  const quote = await loadBundleQuote(admin, registrationId).catch(async (err) => {
    await bundleDbFail(scope, err, "bundle_quote_unavailable", { registrationId });
    return undefined;
  });
  if (quote === undefined) {
    const code = "bundle_quote_unavailable";
    return { ok: false, code, message: bundleFailureMessage(code, dict.bundlePricing.errors) };
  }
  const result = await acceptRegistrationLead({
    admin,
    enrollClient: admin,
    locale,
    dict,
    registrationId,
    enrollServiceRole: true,
    actorId: input.actorId ?? undefined,
    paidCapture: Boolean(payment),
    feePayment: payment
      ? { method: payment.method, paidOn: payment.paidOn ?? bundleToday(), amount: quote?.amountDue ?? 0 }
      : undefined,
  });
  if (result.ok) return result;
  if (result.code) return { ...result, code: result.code };
  const { code } = await bundleFail(scope, bundleAcceptFailureCode(dict, result.message), { registrationId });
  return { ...result, code };
}
