import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { bundleDbFail, bundleFail, bundleRows, bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { settleBundleRegistration } from "@/lib/billing/bundlePricing/server/settleBundleRegistration";
import { amountsMatchForCurrency } from "@/lib/billing/upsertApprovedMonthlyPaymentSupport";
import { notifyAdminsRegistrationPlacement } from "@/lib/email/notifyAdminsRegistrationPlacement";
import { logServerException, logServerWarn } from "@/lib/logging/serverActionLog";

type CaptureResult = { ok: true; skipped?: string; studentId?: string } | { ok: false };

const SCOPE = "bundle.gatewayCapture";

/**
 * Records a gateway payment for the stored quote, then enrolls once.
 * The payment mark comes first, so a failed enrollment never loses the payment.
 */
export async function applyBundleEnrollmentGatewayCapture(input: {
  admin: SupabaseClient;
  registrationId: string;
  gatewayAmount: number;
  gatewayCurrency: string;
  locale: string;
  acceptedStudentId?: string;
}): Promise<CaptureResult> {
  const { admin, registrationId, locale } = input;
  const meta = { registrationId };
  try {
    const quote = await loadBundleQuote(admin, registrationId);
    if (!quote) {
      await bundleFail(SCOPE, "bundle_quote_missing", meta);
      return { ok: false };
    }
    // The return page reads `already_enrolled` as a confirmed payment.
    if (quote.capturedAt) {
      return { ok: true, skipped: "already_enrolled", studentId: quote.studentId ?? input.acceptedStudentId };
    }
    if (!(quote.amountDue > 0) || !amountsMatchForCurrency(quote.amountDue, input.gatewayAmount, quote.currency)) {
      await logServerWarn(SCOPE, { code: "amount_mismatch", ...meta });
      return { ok: true, skipped: "amount_mismatch" };
    }

    const marked = await bundleRows(
      admin
        .from("registrations")
        .update({
          fee_captured: true,
          enrollment_fee_paid_method: "gateway",
          enrollment_fee_paid_amount: quote.amountDue,
          enrollment_fee_paid_on: bundleToday(),
          intake_state: quote.kind === "drop_in" ? "none" : "needs_section",
        })
        .eq("id", registrationId)
        .eq("fee_captured", false)
        .select("id"),
    );
    // Another callback owns this payment.
    if (marked.length === 0) return { ok: true, skipped: "already_enrolled", studentId: input.acceptedStudentId };
  } catch (err) {
    await bundleDbFail(SCOPE, err, "bundle_capture_failed", meta);
    return { ok: false };
  }

  revalidatePath(`/${locale}/dashboard/admin/registrations`, "page");
  try {
    const settled = await settleBundleRegistration({ admin, registrationId, locale });
    if (settled.ok) return { ok: true, studentId: settled.studentId };
    await logServerWarn(SCOPE, { code: settled.code, ...meta });
    if (!settled.staffNotified) {
      await notifyAdminsRegistrationPlacement({ admin, locale, registrationId, kind: "needs_section" });
    }
  } catch (err) {
    await logServerException(SCOPE, err, { code: "bundle_capture_failed", ...meta });
  }
  // The payment is recorded. Staff finish the enrollment.
  return { ok: true };
}
