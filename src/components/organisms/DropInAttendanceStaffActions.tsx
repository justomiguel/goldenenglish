"use client";

import { Ban, UserCheck, UserX, Wallet } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { dropInMoves } from "@/lib/billing/bundlePricing/dropInQuote";
import type { Dictionary } from "@/types/i18n";
import type { DropInBooking } from "@/types/bundlePricing";

type SetupCopy = Dictionary["bundlePricing"]["setup"];

export function DropInAttendanceStaffActions({
  row,
  busy,
  copy,
  onPay,
  onMove,
  onCancel,
}: {
  row: DropInBooking;
  busy: boolean;
  copy: SetupCopy;
  onPay: () => void;
  onMove: (to: "attended" | "absent") => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {row.status === "pending_payment" ? (
        <Button type="button" size="sm" disabled={busy} onClick={onPay}>
          <Wallet className="h-4 w-4" aria-hidden />
          {copy.markPaid}
        </Button>
      ) : null}
      {dropInMoves(row.status).includes("attended") ? (
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => onMove("attended")}>
          <UserCheck className="h-4 w-4" aria-hidden />
          {copy.markAttended}
        </Button>
      ) : null}
      {dropInMoves(row.status).includes("absent") ? (
        <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => onMove("absent")}>
          <UserX className="h-4 w-4" aria-hidden />
          {copy.markAbsent}
        </Button>
      ) : null}
      {dropInMoves(row.status).includes("cancelled") ? (
        <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={onCancel}>
          <Ban className="h-4 w-4" aria-hidden />
          {copy.markCancelled}
        </Button>
      ) : null}
    </div>
  );
}
