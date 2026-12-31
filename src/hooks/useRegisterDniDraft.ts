"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  clearRegisterDniDraft,
  readRegisterDniDraft,
  registerDniDraftKey,
  writeRegisterDniDraft,
} from "@/lib/register/registerDniDraft";

const listeners = new Set<() => void>();

function emitDraftChange(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

/** Keeps the typed document for this tab, so a reload does not lose it. */
export function useRegisterDniDraft(locale: string, intent: string) {
  const key = registerDniDraftKey(locale, intent);
  const dni = useSyncExternalStore(subscribe, () => readRegisterDniDraft(key) ?? "", () => "");

  const setDni = useCallback((value: string) => {
    writeRegisterDniDraft(key, value);
    emitDraftChange();
  }, [key]);

  const clearDraft = useCallback(() => {
    clearRegisterDniDraft(key);
    emitDraftChange();
  }, [key]);

  return { dni, setDni, clearDraft };
}
