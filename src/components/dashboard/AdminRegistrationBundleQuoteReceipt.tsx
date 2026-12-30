"use client";

import { useId } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { AdminRegistrationReceiptLink } from "@/components/dashboard/AdminRegistrationReceiptLink";
import type { Dictionary } from "@/types/i18n";

export function AdminRegistrationBundleQuoteReceipt({
  registrationId,
  copy,
  disabled,
  note,
  onNote,
  onApprove,
  onReject,
}: {
  registrationId: string;
  copy: Dictionary["bundlePricing"]["funnel"];
  disabled: boolean;
  note: string;
  onNote: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const noteId = useId();
  return (
    <div className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3 text-sm text-[var(--color-foreground)]">
      <p className="font-medium">{copy.receiptPending}</p>
      <AdminRegistrationReceiptLink registrationId={registrationId} label={copy.viewReceipt} />
      <Button type="button" variant="success" className="min-h-11 w-full" disabled={disabled} onClick={onApprove}>
        <Check className="h-4 w-4" aria-hidden />
        {copy.approveReceipt}
      </Button>
      <label htmlFor={noteId}>{copy.rejectNote}</label>
      <Input id={noteId} value={note} maxLength={200} disabled={disabled} onChange={(e) => onNote(e.target.value)} />
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 w-full"
        disabled={disabled || !note.trim()}
        onClick={onReject}
      >
        <X className="h-4 w-4" aria-hidden />
        {copy.rejectReceipt}
      </Button>
    </div>
  );
}
