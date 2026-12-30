"use client";

import { useState } from "react";
import { moveDropInBookingAction } from "@/app/[locale]/dashboard/admin/academic/dropInBookingActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { PaymentMethod } from "@/lib/billing/paymentMethod";
import type { DropInBooking, DropInStatus } from "@/types/bundlePricing";

export type DropInMoves = ReturnType<typeof useDropInMoves>;

/** Staff status changes for drop-in bookings, with the pay and cancel dialogs. */
export function useDropInMoves(
  locale: string,
  onMoved: (booking: DropInBooking, to: DropInStatus) => void | Promise<void>,
) {
  const mutation = useBundleMutation("bundle.moveDropIn");
  const [payTarget, setPayTarget] = useState<DropInBooking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DropInBooking | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");

  async function move(booking: DropInBooking, to: DropInStatus, payMethod?: PaymentMethod) {
    const ok = await mutation.save(() =>
      moveDropInBookingAction({ locale, bookingId: booking.id, to, method: payMethod ?? null }),
    );
    // Close on failure too, so the error behind the dialog is visible.
    setPayTarget(null);
    setCancelTarget(null);
    if (ok) await onMoved(booking, to);
  }

  return {
    error: mutation.error,
    busy: mutation.busy,
    clearError: mutation.reset,
    payTarget,
    setPayTarget,
    cancelTarget,
    setCancelTarget,
    method,
    setMethod,
    move,
  };
}
