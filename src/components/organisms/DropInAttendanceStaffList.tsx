"use client";

import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { DropInMoveDialogs } from "@/components/molecules/DropInMoveDialogs";
import { DropInAttendanceStaffActions } from "@/components/organisms/DropInAttendanceStaffActions";
import { useDropInAttendanceStaff } from "@/hooks/useDropInAttendanceStaff";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";
import type { Dictionary } from "@/types/i18n";
import type { DropInBooking } from "@/types/bundlePricing";

export type DropInStaffCopy = Pick<Dictionary["bundlePricing"], "dropIn" | "shared" | "errors" | "setup">;

interface DropInAttendanceStaffListProps {
  locale: string;
  bookings: DropInBooking[];
  copy: DropInStaffCopy;
}

export function DropInAttendanceStaffList({ locale, bookings, copy }: DropInAttendanceStaffListProps) {
  const { rows, moves } = useDropInAttendanceStaff({ locale, initial: bookings });
  return (
    <section className="mt-4 space-y-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] p-3">
      <h3 className="text-sm font-semibold text-[var(--color-foreground)]">{copy.dropIn.title}</h3>
      <p className="text-xs text-[var(--color-muted-foreground)]">{copy.dropIn.lead}</p>
      <BundleSetupFeedback error={moves.error} errors={copy.errors} />
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {row.personName} · {formatBundleDate(row.classDate, locale)} · {copy.shared.dropInStatus[row.status]}
            </span>
            <DropInAttendanceStaffActions
              row={row}
              busy={moves.busy}
              copy={copy.setup}
              onPay={() => moves.setPayTarget(row)}
              onMove={(to) => void moves.move(row, to)}
              onCancel={() => moves.setCancelTarget(row)}
            />
          </li>
        ))}
      </ul>
      <DropInMoveDialogs locale={locale} moves={moves} copy={copy.setup} />
    </section>
  );
}
