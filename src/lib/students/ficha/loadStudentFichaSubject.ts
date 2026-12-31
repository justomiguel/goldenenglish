import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { resolveIsAdminSession } from "@/lib/auth/resolveIsAdminSession";
import { resolveActiveRegistrationExtrasPack } from "@/lib/register/packs/resolveActiveRegistrationExtrasPack";
import { logServerAuthzDenied, logSupabaseClientError } from "@/lib/logging/serverActionLog";
import {
  resolveStudentFichaAccess,
  type StudentFichaAccess,
  type StudentFichaViewerRole,
} from "@/lib/students/ficha/studentFichaAccess";

const SCOPE = "loadStudentFichaSubject";

const SUBJECT_COLUMNS =
  "role, is_minor, first_name, last_name, dni_or_passport, home_address_text, care_health_note, care_diet_note, student_ficha, student_ficha_updated_at";

export interface StudentFichaRow {
  role: string | null;
  is_minor: boolean | null;
  first_name: string | null;
  last_name: string | null;
  dni_or_passport: string | null;
  home_address_text: string | null;
  care_health_note: string | null;
  care_diet_note: string | null;
  student_ficha: unknown;
  student_ficha_updated_at: string | null;
}

export interface StudentFichaTutorLink {
  tutor_id: string;
  relationship: string | null;
}

export type StudentFichaSubjectFailure =
  | "ficha_not_available"
  | "ficha_forbidden"
  | "ficha_read_failed";

export type StudentFichaSubject = {
  ok: true;
  admin: SupabaseClient;
  row: StudentFichaRow;
  tutorLinks: StudentFichaTutorLink[];
  access: StudentFichaAccess;
  viewerRole: StudentFichaViewerRole;
};

/**
 * The only door to `profiles.student_ficha`. The API roles have no SELECT on it,
 * so the read uses the service client and the result leaves this function only
 * after the access rule accepts the viewer. `viewerId` must come from the session.
 */
export async function loadStudentFichaSubject(
  viewerId: string,
  studentId: string,
): Promise<StudentFichaSubject | { ok: false; code: StudentFichaSubjectFailure }> {
  const pack = await resolveActiveRegistrationExtrasPack();
  if (pack !== "martial_arts_uniform") return { ok: false, code: "ficha_not_available" };

  const supabase = await createClient();
  const admin = await createAdminClient();
  const [isAdmin, profile, links] = await Promise.all([
    resolveIsAdminSession(supabase, viewerId),
    admin.from("profiles").select(SUBJECT_COLUMNS).eq("id", studentId).maybeSingle(),
    admin.from("tutor_student_rel").select("tutor_id, relationship").eq("student_id", studentId),
  ]);

  const readError = profile.error ?? links.error;
  if (readError) {
    logSupabaseClientError(SCOPE, readError, { code: "ficha_read_failed", studentId });
    return { ok: false, code: "ficha_read_failed" };
  }

  const row = profile.data as unknown as StudentFichaRow | null;
  const tutorLinks = (links.data ?? []) as StudentFichaTutorLink[];
  const granted =
    row?.role === "student"
      ? resolveStudentFichaAccess({
          isAdmin,
          isLinkedTutor: tutorLinks.some((link) => link.tutor_id === viewerId),
          isStudentThemselves: viewerId === studentId,
          isMinor: Boolean(row.is_minor),
          hasTutor: tutorLinks.length > 0,
        })
      : null;

  if (!row || !granted) {
    logServerAuthzDenied(SCOPE, { code: "ficha_forbidden", studentId });
    return { ok: false, code: "ficha_forbidden" };
  }

  return { ok: true, admin, row, tutorLinks, access: granted.access, viewerRole: granted.role };
}
