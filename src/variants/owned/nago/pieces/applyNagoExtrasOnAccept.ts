import type { SupabaseClient } from "@supabase/supabase-js";
import { parseNagoTenantExtras } from "@/variants/owned/nago/pieces/parseNagoTenantExtras";
import { buildNagoProfileFill } from "@/variants/owned/nago/pieces/buildNagoProfileFill";
import type { NagoCareNoteLabels } from "@/variants/owned/nago/pieces/types";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";

/** Copies the ficha of an accepted lead. A value that the profile already has stays. */
export async function applyNagoExtrasOnAccept(input: {
  admin: SupabaseClient;
  studentId: string;
  tenantExtras: unknown;
  labels: NagoCareNoteLabels;
}): Promise<void> {
  const extras = parseNagoTenantExtras(input.tenantExtras);
  if (!extras) return;

  const { data, error } = await input.admin
    .from("profiles")
    .select("home_address_text, care_health_note, care_diet_note, student_ficha")
    .eq("id", input.studentId)
    .maybeSingle();

  if (error) {
    logSupabaseClientError("applyNagoExtrasOnAccept:select", error, {
      studentId: input.studentId,
    });
    return;
  }

  const patch: Record<string, unknown> = buildNagoProfileFill(data, extras, input.labels);
  if (data?.student_ficha == null) {
    patch.student_ficha = extras;
    patch.student_ficha_updated_at = new Date().toISOString();
  }
  if (Object.keys(patch).length === 0) return;

  const { error: updateError } = await input.admin
    .from("profiles")
    .update(patch)
    .eq("id", input.studentId);

  if (updateError) {
    logSupabaseClientError("applyNagoExtrasOnAccept:update", updateError, {
      studentId: input.studentId,
    });
  }
}

export function nagoCareLabelsFromRegisterDict(pack: {
  careInsurance: string;
  careBloodType: string;
  careCondition: string;
  careHealthCenter: string;
  careAllergies: string;
  careNone: string;
}): NagoCareNoteLabels {
  return {
    insurance: pack.careInsurance,
    bloodType: pack.careBloodType,
    condition: pack.careCondition,
    healthCenter: pack.careHealthCenter,
    allergies: pack.careAllergies,
    none: pack.careNone,
  };
}

