"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { acceptRegistrationLead } from "@/lib/register/acceptRegistrationLead";
import { parseRegistrationIntakeState } from "@/lib/register/registrationIntake";
import {
  loadRegistrationIntakeLead,
  requireRegistrationIntakeAdmin,
  revalidateRegistrationInbox,
} from "@/lib/register/registrationIntakeActionSupport";
import { requestedRegistrationSectionIds } from "@/lib/register/requestedRegistrationSectionIds";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import {
  applyBundleStaffPayment,
  isLegacyBundleStaffPayment,
} from "@/lib/register/applyBundleStaffPayment";
import {
  parsePaidOn,
  parseStaffFeeAmount,
  paymentMethodSchema,
  todayIsoDate,
} from "@/lib/billing/paymentMethod";
import {
  parseJoinDispositionInput,
  type JoinBillingDisposition,
} from "@/lib/billing/joinBillingDispositionSchema";

export type IntakeActionResult = { ok: true } | { ok: false; code: string };

export async function recordRegistrationFeePaymentAction(input: {
  locale: string;
  registrationId: string;
  method: string;
  amount: number;
  paidOn: string;
  note?: string;
  joinDisposition: JoinBillingDisposition;
}): Promise<IntakeActionResult> {
  const method = paymentMethodSchema.safeParse(input.method);
  const amount = parseStaffFeeAmount(input.amount);
  const paidOn = parsePaidOn(input.paidOn, todayIsoDate());
  const disposition = parseJoinDispositionInput(input.joinDisposition);
  if (!method.success || amount == null || !paidOn || !disposition) {
    return { ok: false, code: "validation" };
  }
  const auth = await requireRegistrationIntakeAdmin();
  if (!auth.ok) return auth;
  const admin = await createAdminClient();
  const lead = await loadRegistrationIntakeLead(admin, input.registrationId);
  if (!lead) return { ok: false, code: "not_found" };
  const marker = readBundleMarker(lead.fee_snapshot);
  const state = parseRegistrationIntakeState(lead.intake_state);
  if (!marker && state !== "awaiting_fee" && state !== "receipt_pending") {
    return { ok: false, code: "not_found" };
  }
  const sectionIds = requestedRegistrationSectionIds({
    preferred_section_id: lead.preferred_section_id ?? null,
    additionalSectionIds: lead.additional_section_ids ?? [],
  });
  if (sectionIds.length === 0) return { ok: false, code: "needs_section" };
  if (marker) {
    const paid = await applyBundleStaffPayment({
      admin,
      registrationId: input.registrationId,
      locale: input.locale,
      snapshot: lead.fee_snapshot,
      method: method.data,
      amount,
      paidOn,
      actorId: auth.userId,
    });
    if (!isLegacyBundleStaffPayment(paid)) {
      if (!paid.ok) return paid;
      void recordSystemAudit({
        action: "registration_fee_payment_recorded",
        resourceType: "registration",
        resourceId: input.registrationId,
        payload: {
          student_id: paid.studentId,
          method: method.data,
          amount,
          note: input.note?.trim().slice(0, 200) ?? null,
        },
      });
      revalidateRegistrationInbox(input.locale);
      return { ok: true };
    }
  }

  const { error } = await admin
    .from("registrations")
    .update({ fee_captured: true })
    .eq("id", input.registrationId);
  if (error) {
    logSupabaseClientError("recordRegistrationFeePayment:capture", error, {
      registrationId: input.registrationId,
    });
    return { ok: false, code: "save_failed" };
  }

  const dict = await getDictionary(input.locale);
  const result = await acceptRegistrationLead({
    admin,
    enrollClient: auth.session,
    locale: input.locale,
    dict,
    registrationId: input.registrationId,
    paidCapture: true,
    feePayment: { method: method.data, amount, paidOn },
    joinDisposition: disposition,
    actorId: auth.userId,
  });
  if (!result.ok) return { ok: false, code: result.code ?? "accept_failed" };
  void recordSystemAudit({
    action: "registration_fee_payment_recorded",
    resourceType: "registration",
    resourceId: input.registrationId,
    payload: {
      student_id: result.studentId,
      method: method.data,
      amount,
      note: input.note?.trim().slice(0, 200) ?? null,
    },
  });
  revalidateRegistrationInbox(input.locale);
  return { ok: true };
}
