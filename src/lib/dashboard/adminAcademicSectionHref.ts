import type { AdminStudentDirectorySection } from "@/lib/dashboard/loadAdminStudentDirectoryExtras";

/** Client-safe link to a section of the academic hub. */
export function adminAcademicSectionHref(
  locale: string,
  section: Pick<AdminStudentDirectorySection, "id" | "cohortId">,
): string | null {
  const cohortId = section.cohortId?.trim();
  if (!cohortId) return null;
  return `/${locale}/dashboard/admin/academic/${cohortId}/${section.id}`;
}
