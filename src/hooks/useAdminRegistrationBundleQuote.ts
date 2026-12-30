"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  confirmBundleEnrollmentAction,
  editBundleQuoteSectionsAction,
  loadAdminBundleQuoteDetailAction,
  recordBundlePaymentAction,
  resendBundlePayLinkAction,
  revertBundleCaptureAction,
  setBundleAgreedTotalAction,
} from "@/app/[locale]/dashboard/admin/registrations/bundleQuoteActions";
import { rejectRegistrationReceiptAction } from "@/app/[locale]/dashboard/admin/registrations/registrationIntakeActions";
import type { AdminBundleQuoteDetail } from "@/lib/dashboard/loadAdminBundleQuoteDetail";
import { todayIsoDate, type PaymentMethod } from "@/lib/billing/paymentMethod";
import { logClientException } from "@/lib/logging/clientLog";

type Result = { ok: true } | { ok: false; code: string };
export type BundleQuoteTask = "total" | "sections" | "resend" | "payment" | "confirm" | "revert" | "reject";

const REJECT_CODES: Record<string, string> = {
  forbidden: "bundle_forbidden",
  not_found: "bundle_quote_missing",
  save_failed: "bundle_save_failed",
};

function initialTotal({ summary }: AdminBundleQuoteDetail): string {
  const total = summary.agreedTotal ?? (summary.status === "priced" ? summary.monthlyTotal : null);
  return total == null ? "" : String(total);
}

/** Staff edit only the new sections. Sections that the student already has stay. */
function editableSectionIds({ summary }: AdminBundleQuoteDetail): string[] {
  return summary.lines.length > 0 ? summary.lines.map((line) => line.sectionId) : summary.sectionIds;
}

export function useAdminRegistrationBundleQuote(input: {
  locale: string;
  registrationId: string;
  enabled: boolean;
}) {
  const { locale, registrationId, enabled } = input;
  const router = useRouter();
  const [detail, setDetail] = useState<AdminBundleQuoteDetail | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [done, setDone] = useState<BundleQuoteTask | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreedTotal, setAgreedTotal] = useState("");
  const [sectionIds, setSectionIds] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [paidOn, setPaidOn] = useState(todayIsoDate());
  const [rejectNote, setRejectNote] = useState("");

  const reload = useCallback(async () => {
    if (!enabled) return;
    try {
      const result = await loadAdminBundleQuoteDetailAction({ locale, registrationId });
      if (!result.ok) {
        setErrorCode(result.code);
        return;
      }
      setDetail(result.detail);
      setSectionIds(editableSectionIds(result.detail));
      setAgreedTotal(initialTotal(result.detail));
      if (result.detail.receiptPending) setMethod("transfer");
    } catch (err) {
      logClientException("bundleQuote.load", err, { code: "bundle_quote_unavailable" });
      setErrorCode("bundle_quote_unavailable");
    }
  }, [enabled, locale, registrationId]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void reload();
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function run(name: BundleQuoteTask, task: () => Promise<Result>) {
    setBusy(true);
    setErrorCode(null);
    setDone(null);
    let result: Result;
    try {
      result = await task();
    } catch (err) {
      logClientException("bundleQuote.save", err, { code: "bundle_save_failed", task: name });
      result = { ok: false, code: "bundle_save_failed" };
    }
    // Some failures follow a saved change, so the view reloads in both cases.
    router.refresh();
    await reload();
    if (result.ok) setDone(name);
    else setErrorCode(result.code);
    setBusy(false);
  }

  const ids = { locale, registrationId };
  return {
    detail,
    errorCode,
    done,
    busy,
    agreedTotal,
    setAgreedTotal,
    sectionIds,
    toggleSection: (id: string) =>
      setSectionIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id])),
    method,
    setMethod,
    paidOn,
    setPaidOn,
    rejectNote,
    setRejectNote,
    retry: async () => {
      setErrorCode(null);
      await reload();
    },
    saveAgreedTotal: async () => {
      if (agreedTotal.trim() === "") {
        setDone(null);
        setErrorCode("bundle_amount_invalid");
        return;
      }
      await run("total", () =>
        setBundleAgreedTotalAction({
          ...ids,
          agreedTotal: Number(agreedTotal),
          ...(detail?.summary.status === "unquoted" ? { sectionIds } : {}),
        }),
      );
    },
    saveSections: () => run("sections", () => editBundleQuoteSectionsAction({ ...ids, sectionIds })),
    resendPayLink: () => run("resend", () => resendBundlePayLinkAction(ids)),
    recordPayment: () => run("payment", () => recordBundlePaymentAction({ ...ids, method, paidOn })),
    approveReceipt: () =>
      run("payment", () => recordBundlePaymentAction({ ...ids, method: "transfer", paidOn })),
    rejectReceipt: () =>
      run("reject", async () => {
        const result = await rejectRegistrationReceiptAction({ ...ids, note: rejectNote });
        if (result.ok) setRejectNote("");
        return result.ok ? result : { ok: false, code: REJECT_CODES[result.code] ?? result.code };
      }),
    confirmEnrollment: () => run("confirm", () => confirmBundleEnrollmentAction(ids)),
    revertCapture: () => run("revert", () => revertBundleCaptureAction(ids)),
  };
}
