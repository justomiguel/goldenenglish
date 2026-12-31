export type StudentFichaAccess = "edit" | "read";
export type StudentFichaViewerRole = "admin" | "parent" | "student";

export interface StudentFichaViewerFacts {
  isAdmin: boolean;
  isLinkedTutor: boolean;
  isStudentThemselves: boolean;
  isMinor: boolean;
  hasTutor: boolean;
}

/** One rule for the loader and the save action. `null` means no access. */
export function resolveStudentFichaAccess(
  facts: StudentFichaViewerFacts,
): { access: StudentFichaAccess; role: StudentFichaViewerRole } | null {
  if (facts.isAdmin) return { access: "edit", role: "admin" };
  if (facts.isStudentThemselves) {
    // The tutor of a linked minor edits the ficha. The minor only reads it.
    return { access: facts.isMinor && facts.hasTutor ? "read" : "edit", role: "student" };
  }
  if (facts.isLinkedTutor) return { access: "edit", role: "parent" };
  return null;
}
