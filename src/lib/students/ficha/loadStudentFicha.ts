import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import { logServerException, logSupabaseClientError } from "@/lib/logging/serverActionLog";
import {
  loadStudentFichaSubject,
  type StudentFichaSubject,
} from "@/lib/students/ficha/loadStudentFichaSubject";
import type { StudentFichaAccess } from "@/lib/students/ficha/studentFichaAccess";
import { parseNagoTenantExtras } from "@/variants/owned/nago/pieces/parseNagoTenantExtras";
import type { NagoTenantExtras } from "@/variants/owned/nago/pieces/types";

export interface StudentFichaTutorPrefill {
  name: string;
  relationship: string;
  phone: string;
}

export interface StudentFichaData {
  studentId: string;
  access: StudentFichaAccess;
  isMinor: boolean;
  ficha: NagoTenantExtras | null;
  updatedAt: string | null;
  tutorPrefill: StudentFichaTutorPrefill | null;
  signerPrefill: { name: string; dni: string };
}

export type StudentFichaLoad =
  | { kind: "hidden" }
  | { kind: "error"; code: string }
  | { kind: "ready"; data: StudentFichaData };

async function loadTutor(subject: StudentFichaSubject, viewerId: string, studentId: string) {
  const link =
    subject.tutorLinks.find((item) => item.tutor_id === viewerId) ?? subject.tutorLinks[0];
  if (!link) return null;
  const { data, error } = await subject.admin
    .from("profiles")
    .select("first_name, last_name, phone, dni_or_passport")
    .eq("id", link.tutor_id)
    .maybeSingle();
  // The tutor only prefills the form. Without it the person types the values.
  if (error) logSupabaseClientError("loadStudentFicha:tutor", error, { studentId });
  if (!data) return null;
  return {
    name: formatProfileNameSurnameFirst(data.first_name, data.last_name),
    relationship: link.relationship?.trim() ?? "",
    phone: String(data.phone ?? "").trim(),
    dni: String(data.dni_or_passport ?? "").trim(),
  };
}

/** Ficha for one screen. `hidden` when the institute has no ficha or the viewer has no access. */
export async function loadStudentFicha(
  viewerId: string,
  studentId: string,
): Promise<StudentFichaLoad> {
  try {
    const subject = await loadStudentFichaSubject(viewerId, studentId);
    if (!subject.ok) {
      return subject.code === "ficha_read_failed"
        ? { kind: "error", code: subject.code }
        : { kind: "hidden" };
    }

    const { row } = subject;
    const isMinor = Boolean(row.is_minor);
    const tutor =
      subject.access === "edit" ? await loadTutor(subject, viewerId, studentId) : null;

    return {
      kind: "ready",
      data: {
        studentId,
        access: subject.access,
        isMinor,
        ficha: parseNagoTenantExtras(row.student_ficha),
        updatedAt: row.student_ficha_updated_at,
        tutorPrefill: tutor
          ? { name: tutor.name, relationship: tutor.relationship, phone: tutor.phone }
          : null,
        signerPrefill: isMinor
          ? { name: tutor?.name ?? "", dni: tutor?.dni ?? "" }
          : {
              name: formatProfileNameSurnameFirst(row.first_name, row.last_name),
              dni: row.dni_or_passport?.trim() ?? "",
            },
      },
    };
  } catch (err) {
    logServerException("loadStudentFicha", err, { code: "ficha_read_failed", studentId });
    return { kind: "error", code: "ficha_read_failed" };
  }
}
