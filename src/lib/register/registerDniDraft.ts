export function registerDniDraftKey(locale: string, intent: string): string {
  return `ge:register-dni-draft:v1:${locale}:${intent}`;
}

/** Returns the saved document. A draft from the old step form also has a `step`, which is ignored. */
export function readRegisterDniDraft(key: string): string | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || !("dni" in parsed)) return null;
    return String(parsed.dni ?? "").trim() || null;
  } catch {
    return null;
  }
}

export function writeRegisterDniDraft(key: string, value: string): void {
  try {
    const dni = value.trim();
    if (!dni) {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, JSON.stringify({ dni }));
  } catch {
    /* private mode / quota */
  }
}

export function clearRegisterDniDraft(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* private mode */
  }
}
