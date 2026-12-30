"use server";

import { z } from "zod";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { paymentMethodSchema } from "@/lib/billing/paymentMethod";
import { revertBundleCapture } from "@/lib/billing/bundlePricing/server/captureBundleRegistration";
import { requoteBundleRegistration } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { sendBundlePayMail } from "@/lib/billing/bundlePricing/server/sendBundlePayMail";
import { settleBundleRegistration } from "@/lib/billing/bundlePricing/server/settleBundleRegistration";
import {
  loadAdminBundleQuoteDetail,
  type AdminBundleQuoteDetail,
} from "@/lib/dashboard/loadAdminBundleQuoteDetail";
import {
  bundleQuoteIdZ,
  bundleQuoteLocaleZ,
  requireBundleLead,
  requireBundleQuoteAdmin,
  revalidateBundleQuoteInbox,
} from "@/lib/dashboard/bundleQuoteActionSupport";

const localeIdZ = z.object({ locale: bundleQuoteLocaleZ, registrationId: bundleQuoteIdZ });
const agreedZ = localeIdZ.extend({ agreedTotal: z.number().finite().min(0), sectionIds: z.array(bundleQuoteIdZ).min(1).max(40).optional() });
const sectionsZ = localeIdZ.extend({ sectionIds: z.array(bundleQuoteIdZ).min(1).max(40) });
const payZ = localeIdZ.extend({
  method: paymentMethodSchema,
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

type Fail = { ok: false; code: string };
type Ok = { ok: true };

async function gate(scope: string, registrationId: string) {
  const auth = await requireBundleQuoteAdmin(scope);
  if (!auth.ok) return auth;
  const lead = await requireBundleLead(auth.admin, registrationId);
  if (!lead.ok) return lead;
  return auth;
}

export async function loadAdminBundleQuoteDetailAction(input: {
  locale: string;
  registrationId: string;
}): Promise<{ ok: true; detail: AdminBundleQuoteDetail } | Fail> {
  const parsed = localeIdZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_request_invalid" };
  const auth = await gate("loadAdminBundleQuoteDetail", parsed.data.registrationId);
  if (!auth.ok) return auth;
  return loadAdminBundleQuoteDetail(auth.admin, parsed.data.registrationId);
}

export async function setBundleAgreedTotalAction(input: {
  locale: string;
  registrationId: string;
  agreedTotal: number;
  /** Needed only when the registration has no saved quote. */
  sectionIds?: string[];
}): Promise<Ok | Fail> {
  const parsed = agreedZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_amount_invalid" };
  const auth = await gate("setBundleAgreedTotal", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const quoted = await requoteBundleRegistration(auth.admin, parsed.data.registrationId, {
    ...(parsed.data.sectionIds ? { sectionIds: parsed.data.sectionIds } : {}),
    agreedTotal: parsed.data.agreedTotal,
    agreedBy: auth.actorId,
  });
  if (!quoted.ok) return quoted;
  await recordSystemAudit({
    action: "bundle_agreed_total_set",
    resourceType: "registration_bundle_quote",
    resourceId: parsed.data.registrationId,
    payload: { agreedTotal: parsed.data.agreedTotal },
  });
  if (quoted.quote.amountDue > 0) {
    const mailed = await sendBundlePayMail({
      admin: auth.admin,
      registrationId: parsed.data.registrationId,
      locale: parsed.data.locale,
    });
    revalidateBundleQuoteInbox(parsed.data.locale);
    // The total is saved even when the email fails.
    return mailed.ok ? { ok: true } : { ok: false, code: mailed.code };
  }
  revalidateBundleQuoteInbox(parsed.data.locale);
  return { ok: true };
}

export async function editBundleQuoteSectionsAction(input: {
  locale: string;
  registrationId: string;
  sectionIds: string[];
}): Promise<Ok | Fail> {
  const parsed = sectionsZ.safeParse(input);
  if (!parsed.success) {
    const empty = Array.isArray(input?.sectionIds) && input.sectionIds.length === 0;
    return { ok: false, code: empty ? "bundle_no_sections" : "bundle_request_invalid" };
  }
  const auth = await gate("editBundleQuoteSections", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const quoted = await requoteBundleRegistration(auth.admin, parsed.data.registrationId, {
    sectionIds: parsed.data.sectionIds,
    agreedBy: auth.actorId,
  });
  if (!quoted.ok) return quoted;
  await recordSystemAudit({
    action: "bundle_sections_edited",
    resourceType: "registration_bundle_quote",
    resourceId: parsed.data.registrationId,
    payload: { sectionCount: parsed.data.sectionIds.length },
  });
  revalidateBundleQuoteInbox(parsed.data.locale);
  return { ok: true };
}

export async function resendBundlePayLinkAction(input: {
  locale: string;
  registrationId: string;
}): Promise<Ok | Fail> {
  const parsed = localeIdZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_request_invalid" };
  const auth = await gate("resendBundlePayLink", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const mailed = await sendBundlePayMail({
    admin: auth.admin,
    registrationId: parsed.data.registrationId,
    locale: parsed.data.locale,
  });
  if (!mailed.ok) return mailed;
  revalidateBundleQuoteInbox(parsed.data.locale);
  return { ok: true };
}

export async function recordBundlePaymentAction(input: {
  locale: string;
  registrationId: string;
  method: string;
  paidOn: string;
}): Promise<Ok | Fail> {
  const parsed = payZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_request_invalid" };
  const auth = await gate("recordBundlePayment", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const settled = await settleBundleRegistration({
    admin: auth.admin,
    registrationId: parsed.data.registrationId,
    locale: parsed.data.locale,
    payment: { method: parsed.data.method, paidOn: parsed.data.paidOn },
    actorId: auth.actorId,
  });
  // A failed capture can still leave the payment marked.
  revalidateBundleQuoteInbox(parsed.data.locale);
  if (!settled.ok) return { ok: false, code: settled.code };
  await recordSystemAudit({
    action: "bundle_payment_recorded",
    resourceType: "registration_bundle_quote",
    resourceId: parsed.data.registrationId,
    payload: { method: parsed.data.method, paidOn: parsed.data.paidOn },
  });
  return { ok: true };
}

export async function confirmBundleEnrollmentAction(input: {
  locale: string;
  registrationId: string;
}): Promise<Ok | Fail> {
  const parsed = localeIdZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_request_invalid" };
  const auth = await gate("confirmBundleEnrollment", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const settled = await settleBundleRegistration({
    admin: auth.admin,
    registrationId: parsed.data.registrationId,
    locale: parsed.data.locale,
    actorId: auth.actorId,
  });
  // A failed capture can still leave the payment marked.
  revalidateBundleQuoteInbox(parsed.data.locale);
  if (!settled.ok) return { ok: false, code: settled.code };
  await recordSystemAudit({
    action: "bundle_enrollment_confirmed",
    resourceType: "registration_bundle_quote",
    resourceId: parsed.data.registrationId,
    payload: { confirm: true },
  });
  return { ok: true };
}

export async function revertBundleCaptureAction(input: {
  locale: string;
  registrationId: string;
}): Promise<Ok | Fail> {
  const parsed = localeIdZ.safeParse(input);
  if (!parsed.success) return { ok: false, code: "bundle_request_invalid" };
  const auth = await gate("revertBundleCapture", parsed.data.registrationId);
  if (!auth.ok) return auth;
  const reverted = await revertBundleCapture(auth.admin, parsed.data.registrationId, auth.actorId);
  if (!reverted.ok) return reverted;
  await recordSystemAudit({
    action: "bundle_capture_reverted",
    resourceType: "registration_bundle_quote",
    resourceId: parsed.data.registrationId,
    payload: { revert: true },
  });
  revalidateBundleQuoteInbox(parsed.data.locale);
  return { ok: true };
}
