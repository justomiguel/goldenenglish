import type { SupabaseClient } from "@supabase/supabase-js";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { acceptRegistrationLead } from "@/lib/register/acceptRegistrationLead";
import { assertSectionInInscriptionsCohort } from "@/lib/register/assertSectionInInscriptionsCohort";
import { requestedSectionsHaveOpenSeats } from "@/lib/register/requestedSectionsHaveOpenSeats";
import { buildRegistrationEnrollmentFeeInsertFields } from "@/lib/register/buildRegistrationEnrollmentFeeInsertFields";
import { snapshotTotalFromUnknown } from "@/lib/register/registrationIntake";
import { loadRegistrationIntakeLead } from "@/lib/register/registrationIntakeActionSupport";
import { notifyPublicRegistrationReceived } from "@/lib/register/completePublicRegistrationSubmit";
import { todayIsoDate } from "@/lib/billing/paymentMethod";
import { parseJoinDispositionInput, type JoinBillingDisposition } from "@/lib/billing/joinBillingDispositionSchema";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { touchesBundleCohort } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { requoteBundlePaySections } from "@/lib/billing/bundlePricing/server/requoteBundlePaySections";
import { replacedBundleSectionIds } from "@/lib/register/replacedBundleSectionIds";
import { finishPaidBundleSections } from "@/lib/register/bundleAdminRegistration";

export type AssignRegistrationSectionResult = { ok: true } | { ok: false; code: string };

async function bundleTouches(admin: SupabaseClient, sectionIds: string[]): Promise<boolean> {
  try {
    return await touchesBundleCohort(admin, sectionIds);
  } catch {
    return false;
  }
}

/** Assigns one section. A bundle lead requotes the full set and keeps agreed totals. */
export async function assignRegistrationSectionCore(input: {
  admin: SupabaseClient;
  session: SupabaseClient;
  locale: string;
  registrationId: string;
  sectionId: string;
  joinDisposition: JoinBillingDisposition;
  actorId: string;
}): Promise<AssignRegistrationSectionResult> {
  const lead = await loadRegistrationIntakeLead(input.admin, input.registrationId);
  if (!lead) return { ok: false, code: "not_found" };
  const cohort = await assertSectionInInscriptionsCohort(input.admin, input.sectionId);
  if (!cohort.ok) return cohort;
  const open = await requestedSectionsHaveOpenSeats(input.admin, [input.sectionId]);
  if (!open) return { ok: false, code: "section_full" };

  const nextIds = replacedBundleSectionIds(
    lead.preferred_section_id,
    lead.additional_section_ids,
    input.sectionId,
  );
  const marker = readBundleMarker(lead.fee_snapshot);
  const bundle = Boolean(marker) || (await bundleTouches(input.admin, nextIds));
  if (bundle) {
    if (marker?.kind === "drop_in") return { ok: false, code: "bundle_not_available" };
    if (lead.fee_captured) {
      const settled = await finishPaidBundleSections({
        admin: input.admin,
        registrationId: input.registrationId,
        locale: input.locale,
        actorId: input.actorId,
      });
      return settled.ok ? { ok: true } : { ok: false, code: settled.code };
    }
    const fresh = await requoteBundlePaySections({
      admin: input.admin,
      registrationId: input.registrationId,
      sectionIds: nextIds,
      locale: input.locale,
      mail: true,
    });
    if (!fresh.ok) return fresh;
    const { error } = await input.admin
      .from("registrations")
      .update({
        preferred_section_id: input.sectionId,
        additional_section_ids: nextIds.filter((id) => id !== input.sectionId),
        proposed_section_id: null,
      })
      .eq("id", input.registrationId);
    if (error) {
      logSupabaseClientError("assignRegistrationSection:bundle", error, {
        registrationId: input.registrationId,
      });
      return { ok: false, code: "save_failed" };
    }
    void recordSystemAudit({
      action: "registration_section_assigned",
      resourceType: "registration",
      resourceId: input.registrationId,
      payload: { section_id: input.sectionId, section_ids: nextIds },
    });
    return { ok: true };
  }

  const quoted = await buildRegistrationEnrollmentFeeInsertFields({
    admin: input.admin,
    sectionIds: [input.sectionId],
    nowIso: new Date().toISOString(),
  });
  const additional = (lead.additional_section_ids ?? []).filter((id) => id !== input.sectionId);
  const { error } = await input.admin
    .from("registrations")
    .update({
      preferred_section_id: input.sectionId,
      additional_section_ids: additional,
      fee_snapshot: quoted.fee_snapshot,
      intake_state: lead.fee_captured ? "needs_section" : quoted.intake_state,
      proposed_section_id: null,
    })
    .eq("id", input.registrationId);
  if (error) {
    logSupabaseClientError("assignRegistrationSection:update", error, {
      registrationId: input.registrationId,
    });
    return { ok: false, code: "save_failed" };
  }
  void recordSystemAudit({
    action: "registration_section_assigned",
    resourceType: "registration",
    resourceId: input.registrationId,
    payload: { section_id: input.sectionId },
  });
  if (lead.fee_captured) {
    const disposition = parseJoinDispositionInput(input.joinDisposition);
    if (!disposition) return { ok: false, code: "validation" };
    const dict = await getDictionary(input.locale);
    const result = await acceptRegistrationLead({
      admin: input.admin,
      enrollClient: input.session,
      locale: input.locale,
      dict,
      registrationId: input.registrationId,
      paidCapture: true,
      feePayment: {
        method: "gateway",
        amount: Math.max(snapshotTotalFromUnknown(lead.fee_snapshot), 0.01),
        paidOn: todayIsoDate(),
      },
      joinDisposition: disposition,
      actorId: input.actorId,
    });
    if (!result.ok) return { ok: false, code: result.code ?? "accept_failed" };
  } else if (quoted.fee_snapshot.total > 0 && quoted.pay_token) {
    const dict = await getDictionary(input.locale);
    await notifyPublicRegistrationReceived({
      locale: input.locale,
      dict,
      isMinor: false,
      studentFirstName: lead.first_name,
      studentLastName: lead.last_name,
      studentEmail: lead.email ?? "",
      tutorName: null,
      tutorEmail: lead.tutor_email,
      sectionLabel: null,
      payToken: lead.pay_token ?? quoted.pay_token,
      snapshotTotal: quoted.fee_snapshot.total,
      snapshotCurrency: quoted.fee_snapshot.currency,
      feeSnapshot: quoted.fee_snapshot,
    });
  }
  return { ok: true };
}
