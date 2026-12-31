"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  saveStudentFichaAction,
  type SaveStudentFichaResult,
} from "@/app/[locale]/dashboard/profile/studentFichaActions";
import { logClientException } from "@/lib/logging/clientLog";

export type StudentFichaFailure = Extract<SaveStudentFichaResult, { ok: false }>;

export function useStudentFichaSave(input: { locale: string; studentId: string }) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<StudentFichaFailure | null>(null);

  async function save(payload: { ficha: unknown; protocolAccepted: boolean }): Promise<boolean> {
    setIsLoading(true);
    setError(null);
    try {
      const result = await saveStudentFichaAction({ ...input, ...payload });
      if (!result.ok) {
        setError(result);
        return false;
      }
      router.refresh();
      return true;
    } catch (err) {
      logClientException("useStudentFichaSave", err);
      setError({ ok: false, code: "ficha_connection_failed" });
      return false;
    } finally {
      setIsLoading(false);
    }
  }

  return { isLoading, error, save, clearError: () => setError(null) };
}
