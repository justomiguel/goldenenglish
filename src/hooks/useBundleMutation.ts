"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { logClientException } from "@/lib/logging/clientLog";

type ActionResult = { ok: true } | { ok: false; code: string };

/** Runs one bundle pricing action. Returns the result, or null after a failure. */
export function useBundleMutation(scope: string) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  function reset() {
    setError(null);
    setSaved(false);
  }

  async function call<T extends ActionResult>(
    action: () => Promise<T>,
    fallback: BundleErrorCode,
  ): Promise<Extract<T, { ok: true }> | null> {
    setBusy(true);
    reset();
    try {
      const result = await action();
      if (result.ok) return result as Extract<T, { ok: true }>;
      setError(result.code);
      return null;
    } catch (err) {
      logClientException(scope, err, { code: fallback });
      setError(fallback);
      return null;
    } finally {
      setBusy(false);
    }
  }

  function load<T extends ActionResult>(action: () => Promise<T>) {
    return call(action, "bundle_quote_unavailable");
  }

  async function save(action: () => Promise<ActionResult>): Promise<boolean> {
    const result = await call(action, "bundle_save_failed");
    if (!result) return false;
    setSaved(true);
    router.refresh();
    return true;
  }

  return { error, saved, busy, reset, load, save };
}
