"use client";

import { useCallback, useState } from "react";
import type { LookupRegistrationStudentFound } from "@/lib/register/lookupRegistrationStudent";
import {
  applyRegisterMatch,
  clearRegisterMatch,
  EMPTY_REGISTER_PERSON,
  type RegisterPersonField,
  type RegisterPersonValues,
} from "@/lib/register/registerDocumentPrefill";

interface RegisterPersonState {
  values: RegisterPersonValues;
  edited: ReadonlySet<RegisterPersonField>;
  match: { firstName: string; lastName: string } | null;
}

const EMPTY: RegisterPersonState = {
  values: EMPTY_REGISTER_PERSON,
  edited: new Set(),
  match: null,
};

/** Student, contact, and tutor values of the registration form, plus the match that filled them. */
export function useRegisterPerson() {
  const [state, setState] = useState<RegisterPersonState>(EMPTY);

  const setField = useCallback((field: RegisterPersonField, value: string) => {
    setState((prev) => {
      const edited = new Set(prev.edited);
      // A field that the person emptied can be filled again by a match.
      if (value) edited.add(field);
      else edited.delete(field);
      return { ...prev, values: { ...prev.values, [field]: value }, edited };
    });
  }, []);

  const applyMatch = useCallback((match: LookupRegistrationStudentFound) => {
    setState((prev) => ({
      ...prev,
      values: applyRegisterMatch(prev.values, prev.edited, match),
      match: { firstName: match.firstName, lastName: match.lastName },
    }));
  }, []);

  const clearMatch = useCallback(() => {
    setState((prev) => ({
      ...prev,
      values: clearRegisterMatch(prev.values, prev.edited),
      match: null,
    }));
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  return { person: state.values, match: state.match, setField, applyMatch, clearMatch, reset };
}
