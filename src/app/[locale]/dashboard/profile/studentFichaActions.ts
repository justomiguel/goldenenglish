"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auditIdentityAction } from "@/lib/audit";
import { defaultLocale, getDictionary, locales, type AppLocale } from "@/lib/i18n/dictionaries";
import {
  logServerActionException,
  logServerAuthzDenied,
  logServerWarn,
  logSupabaseClientError,
} from "@/lib/logging/serverActionLog";
import { createClient } from "@/lib/supabase/server";
import { loadStudentFichaSubject } from "@/lib/students/ficha/loadStudentFichaSubject";
import { nagoCareLabelsFromRegisterDict } from "@/variants/owned/nago/pieces/applyNagoExtrasOnAccept";
import { buildNagoProfileFill } from "@/variants/owned/nago/pieces/buildNagoProfileFill";
import { firstNagoFichaIssue } from "@/variants/owned/nago/pieces/nagoFichaIssue";
import { parseNagoTenantExtras } from "@/variants/owned/nago/pieces/parseNagoTenantExtras";
import { buildNagoExtrasSchema } from "@/variants/owned/nago/pieces/schema";

const S = "saveStudentFichaAction";

const requestSchema = z.object({
  locale: z.string().min(2).max(8),
  studentId: z.string().uuid(),
  protocolAccepted: z.boolean(),
  ficha: z.record(z.string(), z.unknown()),
});

export type SaveStudentFichaResult = { ok: true } | { ok: false; code: string; field?: string };

/** Saves the optional ficha. A partial ficha is rejected and the result names the field. */
export async function saveStudentFichaAction(raw: unknown): Promise<SaveStudentFichaResult> {
  const request = requestSchema.safeParse(raw);
  if (!request.success) {
    logServerWarn(S, { code: "ficha_invalid_request" });
    return { ok: false, code: "ficha_invalid_request" };
  }
  const { studentId } = request.data;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      logServerAuthzDenied(S, { code: "ficha_session_missing", studentId });
      return { ok: false, code: "ficha_session_missing" };
    }

    const subject = await loadStudentFichaSubject(user.id, studentId);
    if (!subject.ok) return { ok: false, code: subject.code };
    if (subject.access !== "edit") {
      logServerAuthzDenied(S, { code: "ficha_minor_read_only", studentId });
      return { ok: false, code: "ficha_minor_read_only" };
    }

    const { row } = subject;
    const parsed = buildNagoExtrasSchema({ isMinor: Boolean(row.is_minor) }).safeParse(
      request.data.ficha,
    );
    if (!parsed.success) {
      const issue = firstNagoFichaIssue(parsed.error);
      logServerWarn(S, { ...issue, studentId });
      return { ok: false, ...issue };
    }
    if (!request.data.protocolAccepted) {
      logServerWarn(S, { code: "ficha_protocol_required", studentId });
      return { ok: false, code: "ficha_protocol_required" };
    }

    const nowIso = new Date().toISOString();
    const signed = parsed.data.protocol;
    const previous = parseNagoTenantExtras(row.student_ficha)?.protocol;
    // The same signer on the same protocol keeps the first acceptance date.
    const sameSignature =
      previous?.version === signed.version &&
      previous.signerName === signed.signerName &&
      previous.signerDni === signed.signerDni;
    const ficha = {
      ...parsed.data,
      protocol: { ...signed, acceptedAt: sameSignature ? previous.acceptedAt : nowIso },
    };

    const locale: AppLocale = locales.includes(request.data.locale as AppLocale)
      ? (request.data.locale as AppLocale)
      : defaultLocale;
    const dict = await getDictionary(locale);
    const fill = buildNagoProfileFill(
      row,
      ficha,
      nagoCareLabelsFromRegisterDict(dict.register.nagoPack),
    );

    const { error } = await subject.admin
      .from("profiles")
      .update({
        ...fill,
        student_ficha: ficha,
        student_ficha_updated_at: nowIso,
        student_ficha_updated_by: user.id,
      })
      .eq("id", studentId);
    if (error) {
      logSupabaseClientError(`${S}:update`, error, { code: "ficha_save_failed", studentId });
      return { ok: false, code: "ficha_save_failed" };
    }

    // Booleans only. The audit trail never stores health text.
    void auditIdentityAction({
      actorId: user.id,
      actorRole: subject.viewerRole,
      action: "update",
      resourceType: "profile",
      resourceId: studentId,
      summary: "Student ficha saved",
      afterValues: {
        firstSave: row.student_ficha == null,
        addressFilled: "home_address_text" in fill,
        healthFilled: "care_health_note" in fill,
        dietFilled: "care_diet_note" in fill,
      },
    });

    revalidatePath(`/${locale}/dashboard/profile`);
    revalidatePath(`/${locale}/dashboard/parent/child/edit`);
    revalidatePath(`/${locale}/dashboard/admin/users/${studentId}`);
    return { ok: true };
  } catch (err) {
    logServerActionException(S, err, { code: "ficha_save_failed", studentId });
    return { ok: false, code: "ficha_save_failed" };
  }
}
