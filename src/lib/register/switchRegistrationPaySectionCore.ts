import type { SupabaseClient } from "@supabase/supabase-js";
import { buildRegistrationEnrollmentFeeInsertFields } from "@/lib/register/buildRegistrationEnrollmentFeeInsertFields";
import {
  loadRegistrationPayLeadByToken,
} from "@/lib/register/loadRegistrationPayLeadByToken";
import { requestedSectionsHaveOpenSeats } from "@/lib/register/requestedSectionsHaveOpenSeats";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { touchesBundleCohort } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";

export type SwitchRegistrationPaySectionResult =
  | { ok: true; needsAccept: boolean; intakeState: string; registrationId: string }
  | {
      ok: false;
      code:
        | "not_found"
        | "enrolled"
        | "section_full"
        | "update_failed"
        | BundleErrorCode;
    };

export async function switchRegistrationPaySectionCore(input: {
  admin: SupabaseClient;
  payToken: string;
  sectionId: string;
  nowIso: string;
}): Promise<SwitchRegistrationPaySectionResult> {
  const lead = await loadRegistrationPayLeadByToken(input.admin, input.payToken);
  if (!lead) return { ok: false, code: "not_found" };
  if (lead.status === "enrolled") return { ok: false, code: "enrolled" };
  if (readBundleMarker(lead.feeSnapshot)) return { ok: false, code: "bundle_not_available" };

  const sectionId = input.sectionId.trim();
  if (!sectionId) return { ok: false, code: "section_full" };

  const nextIds = [sectionId, ...lead.additionalSectionIds.filter((id) => id !== sectionId)];
  try {
    if (await touchesBundleCohort(input.admin, nextIds)) {
      return { ok: false, code: "bundle_not_available" };
    }
  } catch {
    /* A missing plan keeps the legacy switch. */
  }

  const open = await requestedSectionsHaveOpenSeats(input.admin, [sectionId]);
  if (!open) {
    if (
      lead.intakeState === "offer_pending" &&
      lead.proposedSectionId &&
      lead.proposedSectionId === sectionId
    ) {
      const { error } = await input.admin
        .from("registrations")
        .update({ intake_state: "section_full", proposed_section_id: null })
        .eq("id", lead.id);
      if (error) return { ok: false, code: "update_failed" };
    }
    return { ok: false, code: "section_full" };
  }

  const quoted = await buildRegistrationEnrollmentFeeInsertFields({
    admin: input.admin,
    sectionIds: [sectionId],
    nowIso: input.nowIso,
  });
  const additional = lead.additionalSectionIds.filter((id) => id !== sectionId);

  const { error } = await input.admin
    .from("registrations")
    .update({
      preferred_section_id: sectionId,
      additional_section_ids: additional,
      fee_snapshot: quoted.fee_snapshot,
      intake_state: quoted.intake_state,
      proposed_section_id: null,
    })
    .eq("id", lead.id);
  if (error) {
    logSupabaseClientError("switchRegistrationPaySection:update", error, {
      registrationId: lead.id,
    });
    return { ok: false, code: "update_failed" };
  }

  return {
    ok: true,
    needsAccept: lead.feeCaptured,
    intakeState: quoted.intake_state,
    registrationId: lead.id,
  };
}
