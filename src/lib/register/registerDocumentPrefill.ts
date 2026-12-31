import { normalizeRegistrationDocument } from "@/lib/register/normalizeRegistrationDocument";

/** Shorter text is a document that the person did not finish typing. */
const MIN_LOOKUP_LENGTH = 6;

export interface RegisterPersonValues {
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  phone: string;
  tutorName: string;
  tutorDni: string;
  tutorEmail: string;
  tutorPhone: string;
  tutorRelationship: string;
}

export type RegisterPersonField = keyof RegisterPersonValues;

export const EMPTY_REGISTER_PERSON: RegisterPersonValues = {
  firstName: "",
  lastName: "",
  birthDate: "",
  email: "",
  phone: "",
  tutorName: "",
  tutorDni: "",
  tutorEmail: "",
  tutorPhone: "",
  tutorRelationship: "",
};

const FIELDS = Object.keys(EMPTY_REGISTER_PERSON) as RegisterPersonField[];

/** One key for the same document written in different ways. Null when it is too short to look up. */
export function registrationLookupKey(raw: string): string | null {
  const key = normalizeRegistrationDocument(raw).toLowerCase();
  return key.length >= MIN_LOOKUP_LENGTH ? key : null;
}

/** Fill the fields that the person did not edit. */
export function applyRegisterMatch(
  current: RegisterPersonValues,
  edited: ReadonlySet<RegisterPersonField>,
  match: RegisterPersonValues,
): RegisterPersonValues {
  const next = { ...current };
  for (const field of FIELDS) {
    if (!edited.has(field)) next[field] = match[field] ?? "";
  }
  return next;
}

/** Remove the values that came from a match. Keep the values that the person typed. */
export function clearRegisterMatch(
  current: RegisterPersonValues,
  edited: ReadonlySet<RegisterPersonField>,
): RegisterPersonValues {
  return applyRegisterMatch(current, edited, EMPTY_REGISTER_PERSON);
}
