import type { SupabaseClient } from "@supabase/supabase-js";
import { getDefaultSectionMaxStudents } from "@/lib/academics/getDefaultSectionMaxStudents";
import { AnalyticsEntity } from "@/lib/analytics/eventConstants";
import { sanitizeAnalyticsMetadata } from "@/lib/analytics/sanitizeMetadata";
import { auditFinanceAction } from "@/lib/audit/domainAudit";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import {
  BundleDbFailure,
  bundleDbFail,
  bundleFail,
  bundleRows,
  bundleToday,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";
import { paymentMethodSchema, type PaymentMethod } from "@/lib/billing/paymentMethod";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import type { BundleQuote } from "@/types/bundlePricing";

export type BundlePayment = { method: PaymentMethod; paidOn: string };
export type BundleCaptureResult =
  | { ok: true; already: boolean; quote: BundleQuote; paymentIds: string[] }
  | BundleFailure;

/** Reads the payment that staff or a gateway already marked on the registration. */
export async function readMarkedBundlePayment(
  admin: SupabaseClient,
  registrationId: string,
): Promise<BundlePayment | null> {
  const [row] = await bundleRows(
    admin.from("registrations")
      .select("fee_captured, enrollment_fee_paid_method, enrollment_fee_paid_on")
      .eq("id", registrationId),
  );
  if (row?.fee_captured !== true) return null;
  const method = paymentMethodSchema.safeParse(row.enrollment_fee_paid_method);
  return {
    method: method.success ? method.data : "other",
    paidOn: row.enrollment_fee_paid_on ? String(row.enrollment_fee_paid_on).slice(0, 10) : bundleToday(),
  };
}

/** Checks that a quote can be captured before any account is created. */
export async function checkBundleCapture(
  admin: SupabaseClient,
  registrationId: string,
  payment?: BundlePayment | null,
): Promise<{ ok: true; quote: BundleQuote; payment: BundlePayment | null } | BundleFailure> {
  const scope = "bundle.checkCapture";
  try {
    const quote = await loadBundleQuote(admin, registrationId);
    if (!quote) return bundleFail(scope, "bundle_quote_missing", { registrationId });
    if (quote.status !== "priced") return bundleFail(scope, "bundle_review_pending", { registrationId });
    const paid = (await readMarkedBundlePayment(admin, registrationId)) ?? payment ?? null;
    if (quote.amountDue > 0 && !paid && !quote.capturedAt) {
      return bundleFail(scope, "bundle_payment_required", { registrationId });
    }
    return { ok: true, quote, payment: paid };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_quote_unavailable", { registrationId });
  }
}

/** Idempotent. Enrolls every quoted section and records every paid line. */
export async function captureBundleRegistration(input: {
  admin: SupabaseClient;
  registrationId: string;
  studentId: string | null;
  payment?: BundlePayment | null;
  actorId?: string | null;
}): Promise<BundleCaptureResult> {
  const { admin, registrationId, studentId } = input;
  const scope = "bundle.capture";
  const checked = await checkBundleCapture(admin, registrationId, input.payment);
  if (!checked.ok) return checked;
  const { quote, payment } = checked;
  try {
    if (!quote.capturedAt && quote.amountDue > 0 && payment) {
      // Keep the payment visible when the enrollment fails.
      await bundleRows(
        admin.from("registrations").update({
          fee_captured: true,
          enrollment_fee_paid_method: payment.method,
          enrollment_fee_paid_amount: quote.amountDue,
          enrollment_fee_paid_on: payment.paidOn,
        }).eq("id", registrationId),
      );
    }
    const { data, error } = await admin.rpc("bundle_capture", {
      p_registration_id: registrationId,
      p_student_id: studentId,
      p_method: payment?.method ?? null,
      p_paid_on: payment?.paidOn ?? null,
      p_default_max: getDefaultSectionMaxStudents(),
    });
    if (error) {
      const failure = await bundleDbFail(scope, new BundleDbFailure(error), "bundle_capture_failed", { registrationId });
      if (studentId && quote.kind === "bundle") {
        await bundleRows(
          admin.from("registrations").update({
            accepted_student_id: studentId,
            intake_state: failure.code === "bundle_section_full" ? "section_full" : "needs_section",
          }).eq("id", registrationId).neq("status", "enrolled"),
        );
      }
      return failure;
    }
    const out = (data ?? {}) as { already?: boolean; payment_ids?: string[] };
    const paymentIds = out.payment_ids ?? [];
    if (out.already) return { ok: true, already: true, quote, paymentIds };

    if (studentId && quote.kind === "bundle") await syncBundleCharges(admin, [studentId]);
    await auditFinanceAction({
      actorId: input.actorId ?? null,
      actorRole: input.actorId ? "admin" : "system",
      action: "approve",
      resourceType: "registration_bundle_quote",
      resourceId: registrationId,
      summary: "Bundle registration captured",
      afterValues: { amount: quote.amountDue, currency: quote.currency, payment_method: payment?.method ?? null },
      metadata: { kind: quote.kind, student_id: studentId, payment_ids: paymentIds, section_ids: quote.sectionIds },
    });
    if (studentId) {
      // The gateway callback has no session, so this insert uses the service client.
      const { error: eventError } = await admin.from("user_events").insert({
        user_id: studentId,
        event_type: "action",
        entity: AnalyticsEntity.bundleRegistrationPaid,
        metadata: sanitizeAnalyticsMetadata({
          year: quote.year,
          month: quote.month,
          sections: quote.sectionIds.length,
          method: payment?.method ?? "none",
        }),
      });
      if (eventError) await logSupabaseClientError("bundle.captureEvent", eventError, { registrationId });
    }
    return { ok: true, already: false, quote, paymentIds };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_capture_failed", { registrationId });
  }
}

export async function revertBundleCapture(
  admin: SupabaseClient,
  registrationId: string,
  actorId: string,
): Promise<{ ok: true } | BundleFailure> {
  try {
    const quote = await loadBundleQuote(admin, registrationId);
    const { data, error } = await admin.rpc("bundle_revert", { p_registration_id: registrationId });
    if (error) throw new BundleDbFailure(error);
    if (quote?.studentId) await syncBundleCharges(admin, [quote.studentId]);
    const out = (data ?? {}) as { payment_ids?: string[]; enrollment_ids?: string[] };
    await auditFinanceAction({
      actorId,
      actorRole: "admin",
      action: "update",
      resourceType: "registration_bundle_quote",
      resourceId: registrationId,
      summary: "Bundle registration capture reverted",
      beforeValues: { amount: quote?.amountDue ?? 0 },
      metadata: { payment_ids: out.payment_ids ?? [], enrollment_ids: out.enrollment_ids ?? [] },
    });
    return { ok: true };
  } catch (err) {
    return bundleDbFail("bundle.revert", err, "bundle_save_failed", { registrationId });
  }
}
