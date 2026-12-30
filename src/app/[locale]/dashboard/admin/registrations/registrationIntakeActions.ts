"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { acceptRegistrationLead } from "@/lib/register/acceptRegistrationLead";
import { parseRegistrationWaiveReason } from "@/lib/register/parseRegistrationWaiveReason";
import { receiptSignedUrlForAdmin } from "@/lib/payments/receiptSignedUrl";
import {
  parseRegistrationIntakeState,
  snapshotTotalFromUnknown,
} from "@/lib/register/registrationIntake";
import {
  emailRegistrationReceiptRejected,
  loadRegistrationIntakeLead,
  requireRegistrationIntakeAdmin,
  revalidateRegistrationInbox,
} from "@/lib/register/registrationIntakeActionSupport";
import { startAdminRegistrationEnrollmentFeeFlow } from "@/lib/register/startAdminRegistrationEnrollmentFeeFlow";
import { assignRegistrationSectionCore } from "@/lib/register/assignRegistrationSectionCore";
import {
  applyBundleStaffPayment,
  isLegacyBundleStaffPayment,
} from "@/lib/register/applyBundleStaffPayment";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { todayIsoDate } from "@/lib/billing/paymentMethod";
import {
  parseJoinDispositionInput,
  type JoinBillingDisposition,
} from "@/lib/billing/joinBillingDispositionSchema";

export type IntakeActionResult = { ok: true } | { ok: false; code: string };

export async function waiveRegistrationFeeAction(input: {
  locale: string;
  registrationId: string;
  reason: string;
  joinDisposition: JoinBillingDisposition;
}): Promise<IntakeActionResult> {
  const reason = parseRegistrationWaiveReason(input.reason);
  if (!reason) return { ok: false, code: "reason_required" };
  const disposition = parseJoinDispositionInput(input.joinDisposition);
  if (!disposition) return { ok: false, code: "validation" };
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const admin = await createAdminClient();
  const lead = await loadRegistrationIntakeLead(admin, input.registrationId);
  if (!lead) return { ok: false, code: "not_found" };
  const dict = await getDictionary(input.locale);
  const result = await acceptRegistrationLead({
    admin,
    enrollClient: auth.session,
    locale: input.locale,
    dict,
    registrationId: input.registrationId,
    waiveReason: reason,
    joinDisposition: disposition,
    actorId: auth.userId,
  });
  if (!result.ok) return { ok: false, code: result.code ?? "accept_failed" };
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}

export async function approveRegistrationReceiptAction(input: {
  locale: string;
  registrationId: string;
  joinDisposition: JoinBillingDisposition;
}): Promise<IntakeActionResult> {
  const disposition = parseJoinDispositionInput(input.joinDisposition);
  if (!disposition) return { ok: false, code: "validation" };
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const admin = await createAdminClient();
  const lead = await loadRegistrationIntakeLead(admin, input.registrationId);
  if (!lead || parseRegistrationIntakeState(lead.intake_state) !== "receipt_pending") {
    return { ok: false, code: "not_found" };
  }
  if (readBundleMarker(lead.fee_snapshot)) {
    const paid = await applyBundleStaffPayment({
      admin,
      registrationId: input.registrationId,
      locale: input.locale,
      snapshot: lead.fee_snapshot,
      method: "transfer",
      paidOn: todayIsoDate(),
      actorId: auth.userId,
    });
    if (!isLegacyBundleStaffPayment(paid)) {
      if (!paid.ok) return paid;
      void recordSystemAudit({
        action: "registration_receipt_approved",
        resourceType: "registration",
        resourceId: input.registrationId,
        payload: { student_id: paid.studentId },
      });
      revalidateRegistrationInbox(input.locale);
      return { ok: true };
    }
  }
  const dict = await getDictionary(input.locale);
  const result = await acceptRegistrationLead({
    admin,
    enrollClient: auth.session,
    locale: input.locale,
    dict,
    registrationId: input.registrationId,
    paidCapture: true,
    feePayment: {
      method: "transfer",
      amount: Math.max(snapshotTotalFromUnknown(lead.fee_snapshot), 0.01),
      paidOn: todayIsoDate(),
    },
    joinDisposition: disposition,
    actorId: auth.userId,
  });
  if (!result.ok) return { ok: false, code: result.code ?? "accept_failed" };
  void recordSystemAudit({
    action: "registration_receipt_approved",
    resourceType: "registration",
    resourceId: input.registrationId,
    payload: { student_id: result.studentId },
  });
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}

export async function rejectRegistrationReceiptAction(input: {
  locale: string;
  registrationId: string;
  note: string;
}): Promise<IntakeActionResult> {
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const admin = await createAdminClient();
  const lead = await loadRegistrationIntakeLead(admin, input.registrationId);
  if (!lead) return { ok: false, code: "not_found" };
  const { error } = await admin
    .from("registrations")
    .update({ intake_state: "awaiting_fee" })
    .eq("id", input.registrationId);
  if (error) {
    logSupabaseClientError("rejectRegistrationReceipt:update", error, {
      registrationId: input.registrationId,
    });
    return { ok: false, code: "save_failed" };
  }
  void recordSystemAudit({
    action: "registration_receipt_rejected",
    resourceType: "registration",
    resourceId: input.registrationId,
    payload: { note: input.note.trim().slice(0, 200) },
  });
  await emailRegistrationReceiptRejected(input.locale, lead);
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}

export async function assignRegistrationSectionAction(input: {
  locale: string;
  registrationId: string;
  sectionId: string;
  joinDisposition: JoinBillingDisposition;
}): Promise<IntakeActionResult> {
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const result = await assignRegistrationSectionCore({
    admin: await createAdminClient(),
    session: auth.session,
    locale: input.locale,
    registrationId: input.registrationId,
    sectionId: input.sectionId,
    joinDisposition: input.joinDisposition,
    actorId: auth.userId,
  });
  if (!result.ok) return result;
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}

export async function registrationEnrollmentReceiptUrlAction(
  registrationId: string,
): Promise<{ ok: true; url: string } | { ok: false; code: string }> {
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const lead = await loadRegistrationIntakeLead(await createAdminClient(), registrationId);
  const url = await receiptSignedUrlForAdmin(lead?.enrollment_fee_receipt_path ?? null);
  if (!url) return { ok: false, code: "not_found" };
  return { ok: true, url };
}

export async function startRegistrationEnrollmentFeeFlowAction(input: {
  locale: string;
  registrationId: string;
}): Promise<IntakeActionResult> {
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const dict = await getDictionary(input.locale);
  const result = await startAdminRegistrationEnrollmentFeeFlow({
    admin: await createAdminClient(),
    locale: input.locale,
    dict,
    registrationId: input.registrationId,
  });
  if (!result.ok) return result;
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}
