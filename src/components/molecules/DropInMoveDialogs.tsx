"use client";

import { useId } from "react";
import { Label } from "@/components/atoms/Label";
import { ConfirmActionModal } from "@/components/molecules/ConfirmActionModal";
import type { DropInMoves } from "@/hooks/useDropInMoves";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/billing/paymentMethod";
import type { Dictionary } from "@/types/i18n";

interface DropInMoveDialogsProps {
  locale: string;
  moves: DropInMoves;
  copy: Dictionary["bundlePricing"]["setup"];
}

export function DropInMoveDialogs({ locale, moves, copy }: DropInMoveDialogsProps) {
  const id = useId();
  const { payTarget, cancelTarget } = moves;
  return (
    <>
      <ConfirmActionModal
        open={payTarget != null}
        onOpenChange={(open) => {
          if (!open) moves.setPayTarget(null);
        }}
        title={copy.markPaid}
        description={
          payTarget
            ? [
                payTarget.personName,
                formatBundleDate(payTarget.classDate, locale),
                formatMoneyLabel(payTarget.amount, payTarget.currency, locale),
              ].join(" · ")
            : undefined
        }
        cancelLabel={copy.cancel}
        confirmLabel={copy.confirmPay}
        busy={moves.busy}
        formSlot={
          <div>
            <Label htmlFor={id}>{copy.payMethod}</Label>
            <select
              id={id}
              className="min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
              value={moves.method}
              onChange={(e) => moves.setMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {copy.methods[method]}
                </option>
              ))}
            </select>
          </div>
        }
        onConfirm={() => {
          if (payTarget) void moves.move(payTarget, "paid", moves.method);
        }}
      />
      <ConfirmActionModal
        open={cancelTarget != null}
        onOpenChange={(open) => {
          if (!open) moves.setCancelTarget(null);
        }}
        title={copy.cancelTitle}
        body={cancelTarget?.status === "paid" ? copy.cancelPaidBody : copy.cancelBody}
        cancelLabel={copy.keepBooking}
        confirmLabel={copy.markCancelled}
        confirmVariant="destructive"
        busy={moves.busy}
        onConfirm={() => {
          if (cancelTarget) void moves.move(cancelTarget, "cancelled");
        }}
      />
    </>
  );
}
