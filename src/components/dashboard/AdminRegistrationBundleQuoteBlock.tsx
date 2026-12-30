"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { AdminRegistrationBundleQuoteActions } from "@/components/dashboard/AdminRegistrationBundleQuoteActions";
import { AdminRegistrationBundleQuoteEditors } from "@/components/dashboard/AdminRegistrationBundleQuoteEditors";
import { AdminRegistrationBundleQuoteFacts } from "@/components/dashboard/AdminRegistrationBundleQuoteFacts";
import { AdminRegistrationBundleQuoteReceipt } from "@/components/dashboard/AdminRegistrationBundleQuoteReceipt";
import { useAdminRegistrationBundleQuote } from "@/hooks/useAdminRegistrationBundleQuote";
import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { Dictionary } from "@/types/i18n";

const errorClass =
  "rounded-[var(--layout-border-radius)] border border-[var(--color-error)] p-2 text-sm text-[var(--color-foreground)]";

export function AdminRegistrationBundleQuoteBlock({
  locale,
  registrationId,
  copy,
  disabled,
}: {
  locale: string;
  registrationId: string;
  copy: Dictionary["bundlePricing"];
  disabled: boolean;
}) {
  const quote = useAdminRegistrationBundleQuote({ locale, registrationId, enabled: true });
  const busy = disabled || quote.busy;
  const error = quote.errorCode ? (
    <p role="alert" className={errorClass}>
      {bundleFailureMessage(quote.errorCode, copy.errors)}
    </p>
  ) : null;
  const { detail } = quote;
  if (!detail) {
    if (!error) return <p className="text-sm text-[var(--color-muted-foreground)]">{copy.funnel.loading}</p>;
    return (
      <div className="flex flex-col gap-2">
        {error}
        <Button type="button" variant="secondary" className="min-h-11" onClick={() => void quote.retry()}>
          <RotateCw className="h-4 w-4" aria-hidden />
          {copy.funnel.retry}
        </Button>
      </div>
    );
  }
  const { summary } = detail;
  const paid = detail.feeCaptured || Boolean(summary.capturedAt);
  const priced = summary.status === "priced";
  const editors = paid ? null : (
    <AdminRegistrationBundleQuoteEditors
      copy={copy.funnel}
      status={summary.status}
      disabled={busy}
      agreedTotal={quote.agreedTotal}
      onAgreedTotal={quote.setAgreedTotal}
      onSaveTotal={() => void quote.saveAgreedTotal()}
      sections={detail.sections}
      sectionIds={quote.sectionIds}
      onToggleSection={quote.toggleSection}
      onSaveSections={() => void quote.saveSections()}
    />
  );
  return (
    <div
      aria-busy={quote.busy}
      className="flex flex-col gap-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] p-3"
    >
      <AdminRegistrationBundleQuoteFacts locale={locale} detail={detail} copy={copy} />
      {error}
      {quote.done ? (
        <p role="status" className="text-sm font-medium text-[var(--color-foreground)]">
          {copy.funnel.done[quote.done]}
        </p>
      ) : null}
      {priced ? null : editors}
      {!paid && detail.cashClaimed ? (
        <p className="text-sm font-medium text-[var(--color-foreground)]">{copy.funnel.cashClaimed}</p>
      ) : null}
      {!paid && priced && detail.receiptPending ? (
        <AdminRegistrationBundleQuoteReceipt
          registrationId={registrationId}
          copy={copy.funnel}
          disabled={busy}
          note={quote.rejectNote}
          onNote={quote.setRejectNote}
          onApprove={() => void quote.approveReceipt()}
          onReject={() => void quote.rejectReceipt()}
        />
      ) : null}
      <AdminRegistrationBundleQuoteActions
        copy={copy.funnel}
        disabled={busy}
        priced={priced}
        feeCaptured={paid}
        enrolled={detail.registrationStatus === "enrolled"}
        amountDue={summary.amountDue}
        method={quote.method}
        onMethod={quote.setMethod}
        paidOn={quote.paidOn}
        onPaidOn={quote.setPaidOn}
        onResend={() => void quote.resendPayLink()}
        onRecordPayment={() => void quote.recordPayment()}
        onConfirm={() => void quote.confirmEnrollment()}
        onRevert={() => void quote.revertCapture()}
      />
      {priced ? editors : null}
    </div>
  );
}
