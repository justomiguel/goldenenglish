"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { lookupRegistrationStudentAction } from "@/app/[locale]/register/lookupRegistrationStudentAction";
import { logClientException } from "@/lib/logging/clientLog";
import type {
  LookupRegistrationStudentFound,
  LookupRegistrationStudentResult,
} from "@/lib/register/lookupRegistrationStudent";
import { registrationLookupKey } from "@/lib/register/registerDocumentPrefill";

export const REGISTER_LOOKUP_DELAY_MS = 500;

export type RegisterLookupStatus = "idle" | "searching" | "found" | "missing" | "failed";

interface LookupOutcome {
  key: string | null;
  status: RegisterLookupStatus;
  failureCode: string | null;
}

const NO_OUTCOME: LookupOutcome = { key: null, status: "idle", failureCode: null };

interface UseRegisterDocumentLookupInput {
  dni: string;
  onMatch: (match: LookupRegistrationStudentFound) => void;
  /** The document changed after a match. */
  onClear: () => void;
}

async function requestLookup(document: string): Promise<LookupRegistrationStudentResult> {
  try {
    return await lookupRegistrationStudentAction(document);
  } catch (err) {
    logClientException("register.documentLookup", err, { code: "lookup_unavailable" });
    return { ok: false, code: "lookup_unavailable" };
  }
}

/** Looks up the document while the person types. No button and no form lock. */
export function useRegisterDocumentLookup({ dni, onMatch, onClear }: UseRegisterDocumentLookupInput) {
  const [outcome, setOutcome] = useState<LookupOutcome>(NO_OUTCOME);
  const requestedKey = useRef<string | null>(null);
  const pending = useRef<Promise<void> | null>(null);
  const matched = useRef(false);
  const callbacks = useRef({ onMatch, onClear });

  useEffect(() => {
    callbacks.current = { onMatch, onClear };
  }, [onMatch, onClear]);

  /** Forget the previous document. A late answer for it is then ignored. */
  const track = useCallback((key: string | null) => {
    if (requestedKey.current === key) return;
    requestedKey.current = null;
    pending.current = null;
    if (matched.current) {
      matched.current = false;
      callbacks.current.onClear();
    }
  }, []);

  /** Look up now, or wait for the lookup that is already running. */
  const settle = useCallback(
    async (raw: string): Promise<void> => {
      const key = registrationLookupKey(raw);
      track(key);
      if (!key) return;
      if (requestedKey.current === key) {
        await pending.current;
        return;
      }
      requestedKey.current = key;
      setOutcome({ key, status: "searching", failureCode: null });
      const request = requestLookup(raw.trim()).then((result) => {
        if (requestedKey.current !== key) return;
        pending.current = null;
        if (!result.ok) {
          // The next blur or submit tries again.
          requestedKey.current = null;
          setOutcome({ key, status: "failed", failureCode: result.code });
          return;
        }
        if (result.found) {
          matched.current = true;
          callbacks.current.onMatch(result);
        }
        setOutcome({ key, status: result.found ? "found" : "missing", failureCode: null });
      });
      pending.current = request;
      await request;
    },
    [track],
  );

  useEffect(() => {
    const key = registrationLookupKey(dni);
    track(key);
    if (!key || requestedKey.current === key) return;
    const timer = setTimeout(() => void settle(dni), REGISTER_LOOKUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dni, settle, track]);

  const current = outcome.key !== null && outcome.key === registrationLookupKey(dni) ? outcome : NO_OUTCOME;
  return { status: current.status, failureCode: current.failureCode, settle };
}
