import type { SupabaseClient } from "@supabase/supabase-js";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { bundleFail, bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import { requoteBundleRegistration } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import {
  captureBundleRegistration,
  checkBundleCapture,
  readMarkedBundlePayment,
  type BundlePayment,
} from "@/lib/billing/bundlePricing/server/captureBundleRegistration";
import { bundleQuoteLabel } from "@/lib/billing/bundlePricing/server/sendBundlePayMail";
import type { StaffFeePayment } from "@/lib/billing/paymentMethod";
import { notifyAdminsRegistrationPlacement } from "@/lib/email/notifyAdminsRegistrationPlacement";
import { notifyRegistrationWelcome } from "@/lib/email/registrationIntakeEmails";
import { logServerException } from "@/lib/logging/serverActionLog";
import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import type { BundleQuote, BundleSnapshotMarker } from "@/types/bundlePricing";
import type { Dictionary } from "@/types/i18n";

export type BundleAcceptFailure = {
  ok: false;
  code: BundleErrorCode;
  message: string;
  /** True when staff already got the placement email. */
  staffNotified?: boolean;
};
export type BundleAcceptSuccess = { ok: true; studentId: string; pendingSectionIds: string[] };
export type BundleAcceptGate = { quote: BundleQuote; payment: BundlePayment | null; actorId: string | null };

type AcceptInput = {
  admin: SupabaseClient;
  dict: Dictionary;
  locale: string;
  registrationId: string;
  paidCapture?: boolean;
  feePayment?: StaffFeePayment;
  waiveReason?: string;
  actorId?: string;
};

function refuse(dict: Dictionary, code: BundleErrorCode): BundleAcceptFailure {
  return { ok: false, code, message: bundleFailureMessage(code, dict.bundlePricing.errors) };
}

/**
 * Runs before `acceptRegistrationLead` creates an account.
 * A drop-in booking ends here because it needs no account.
 */
export async function gateBundleAccept(
  input: AcceptInput,
  marker: BundleSnapshotMarker,
  requestedIds: string[],
): Promise<{ ok: true; gate: BundleAcceptGate } | BundleAcceptSuccess | BundleAcceptFailure> {
  const { admin, dict, registrationId } = input;
  const actorId = input.actorId ?? null;
  if (input.waiveReason) {
    await bundleFail("bundle.accept", "bundle_not_available", { registrationId });
    return refuse(dict, "bundle_not_available");
  }
  const marked = await readMarkedBundlePayment(admin, registrationId).catch(() => null);
  if (!marked) {
    const fresh = await requoteBundleRegistration(
      admin,
      registrationId,
      marker.kind !== "drop_in" && marker.status === "unquoted" ? { sectionIds: requestedIds } : {},
    );
    if (!fresh.ok) return refuse(dict, fresh.code);
    if (fresh.changed && input.paidCapture) return refuse(dict, "bundle_quote_changed");
  }
  const offered: BundlePayment | null = input.paidCapture
    ? { method: input.feePayment?.method ?? "other", paidOn: input.feePayment?.paidOn ?? bundleToday() }
    : null;
  const checked = await checkBundleCapture(admin, registrationId, offered);
  if (!checked.ok) return refuse(dict, checked.code);
  const { quote, payment } = checked;
  if (!marked && input.feePayment && input.paidCapture && quote.amountDue > 0 && input.feePayment.amount !== quote.amountDue) {
    await bundleFail("bundle.accept", "bundle_amount_invalid", { registrationId });
    return refuse(dict, "bundle_amount_invalid");
  }
  if (quote.kind === "drop_in") {
    const done = await captureBundleRegistration({ admin, registrationId, studentId: null, payment, actorId });
    return done.ok ? { ok: true, studentId: "", pendingSectionIds: [] } : refuse(dict, done.code);
  }
  return { ok: true, gate: { quote, payment, actorId } };
}

const str = (v: unknown) => (v == null ? "" : String(v).trim());

/** Replaces the legacy enrollment and billing steps of `acceptRegistrationLead`. */
export async function finishBundleAccept(input: {
  admin: SupabaseClient;
  dict: Dictionary;
  locale: string;
  gate: BundleAcceptGate;
  registration: { id: unknown; first_name: unknown; last_name: unknown; email: unknown; tutor_name: unknown; tutor_email: unknown };
  studentId: string;
  isMinor: boolean;
  skipFamilyWelcome?: boolean;
}): Promise<BundleAcceptSuccess | BundleAcceptFailure> {
  const { admin, dict, locale, gate, registration: reg, studentId, isMinor } = input;
  const registrationId = String(reg.id);
  const done = await captureBundleRegistration({
    admin,
    registrationId,
    studentId,
    payment: gate.payment,
    actorId: gate.actorId,
  });
  if (!done.ok) {
    if (gate.payment) {
      await notifyAdminsRegistrationPlacement({
        admin,
        locale,
        registrationId,
        kind: done.code === "bundle_section_full" ? "section_full" : "needs_section",
      }).catch((err) => logServerException("bundle.acceptPlacementMail", err, { registrationId }));
    }
    return gate.payment ? { ...refuse(dict, done.code), staffNotified: true } : refuse(dict, done.code);
  }
  if (done.already) return { ok: true, studentId, pendingSectionIds: [] };
  void recordSystemAudit({
    action: "registration_accept_enroll",
    resourceType: "registration",
    resourceId: registrationId,
    payload: { student_id: studentId, minor: isMinor, bundle_section_ids: done.quote.sectionIds },
  });
  if (!input.skipFamilyWelcome) {
    const studentName = formatProfileNameSurnameFirst(str(reg.first_name), str(reg.last_name));
    const sectionName = bundleQuoteLabel(done.quote, locale);
    await notifyRegistrationWelcome({
      locale,
      isMinor,
      studentEmail: str(reg.email) || null,
      tutorEmail: str(reg.tutor_email) || null,
      greetingName: (isMinor ? str(reg.tutor_name) : str(reg.first_name)) || studentName,
      studentName,
      sectionName,
      scheduleLabel: sectionName,
    }).catch((err) => logServerException("bundle.acceptWelcomeMail", err, { registrationId }));
  }
  return { ok: true, studentId, pendingSectionIds: [] };
}
