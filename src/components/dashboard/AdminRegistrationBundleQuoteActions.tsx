"use client";

import { useState } from "react";
import { Banknote, Check, Mail, Undo2 } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { ConfirmActionModal } from "@/components/molecules/ConfirmActionModal";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/billing/paymentMethod";
import type { Dictionary } from "@/types/i18n";

type Copy = Dictionary["bundlePricing"]["funnel"];

const METHOD_LABEL = {
  cash: "methodCash",
  transfer: "methodTransfer",
  card: "methodCard",
  gateway: "methodGateway",
  other: "methodOther",
} satisfies Record<PaymentMethod, keyof Copy>;

export function AdminRegistrationBundleQuoteActions({
  copy,
  disabled,
  priced,
  feeCaptured,
  enrolled,
  amountDue,
  method,
  onMethod,
  paidOn,
  onPaidOn,
  onResend,
  onRecordPayment,
  onConfirm,
  onRevert,
}: {
  copy: Copy;
  disabled: boolean;
  priced: boolean;
  feeCaptured: boolean;
  enrolled: boolean;
  amountDue: number;
  method: PaymentMethod;
  onMethod: (value: PaymentMethod) => void;
  paidOn: string;
  onPaidOn: (value: string) => void;
  onResend: () => void;
  onRecordPayment: () => void;
  onConfirm: () => void;
  onRevert: () => void;
}) {
  const [confirmRevert, setConfirmRevert] = useState(false);
  const finish = !enrolled && (feeCaptured || (priced && amountDue <= 0));
  return (
    <div className="flex flex-col gap-2">
      {priced && !feeCaptured && amountDue > 0 ? (
        <>
          <Button type="button" variant="secondary" className="min-h-11 w-full" disabled={disabled} onClick={onResend}>
            <Mail className="h-4 w-4" aria-hidden />
            {copy.resendPayLink}
          </Button>
          <label className="text-sm text-[var(--color-foreground)]" htmlFor="bundle-pay-method">
            {copy.paymentMethod}
          </label>
          <select
            id="bundle-pay-method"
            className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
            value={method}
            disabled={disabled}
            onChange={(event) => onMethod(event.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((item) => (
              <option key={item} value={item}>
                {copy[METHOD_LABEL[item]]}
              </option>
            ))}
          </select>
          <label className="text-sm text-[var(--color-foreground)]" htmlFor="bundle-paid-on">
            {copy.paidOn}
          </label>
          <Input
            id="bundle-paid-on"
            type="date"
            className="min-h-11"
            value={paidOn}
            disabled={disabled}
            onChange={(event) => onPaidOn(event.target.value)}
          />
          <Button type="button" variant="success" className="min-h-11 w-full" disabled={disabled} onClick={onRecordPayment}>
            <Banknote className="h-4 w-4" aria-hidden />
            {copy.recordPayment}
          </Button>
        </>
      ) : null}
      {finish ? (
        <Button type="button" variant="success" className="min-h-11 w-full" disabled={disabled} onClick={onConfirm}>
          <Check className="h-4 w-4" aria-hidden />
          {feeCaptured ? copy.finishEnrollment : copy.confirmEnrollment}
        </Button>
      ) : null}
      {feeCaptured ? (
        <Button type="button" variant="ghost" className="min-h-11 w-full" disabled={disabled} onClick={() => setConfirmRevert(true)}>
          <Undo2 className="h-4 w-4" aria-hidden />
          {copy.revert}
        </Button>
      ) : null}
      <ConfirmActionModal
        open={confirmRevert}
        onOpenChange={setConfirmRevert}
        title={copy.revertConfirmTitle}
        body={copy.revertConfirmBody}
        cancelLabel={copy.cancel}
        confirmLabel={copy.revert}
        confirmVariant="destructive"
        onConfirm={() => {
          setConfirmRevert(false);
          onRevert();
        }}
      />
    </div>
  );
}
