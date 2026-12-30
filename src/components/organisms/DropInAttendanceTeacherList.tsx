"use client";

import { UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { useDropInAttendanceMarks } from "@/hooks/useDropInAttendanceMarks";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";
import type { Dictionary } from "@/types/i18n";
import type { DropInBooking } from "@/types/bundlePricing";

export type DropInTeacherCopy = Pick<Dictionary["bundlePricing"], "dropIn" | "shared" | "errors">;

interface DropInAttendanceTeacherListProps {
  locale: string;
  sectionId: string;
  bookings: DropInBooking[];
  copy: DropInTeacherCopy;
}

export function DropInAttendanceTeacherList({ locale, sectionId, bookings, copy: all }: DropInAttendanceTeacherListProps) {
  const { dropIn: copy, errors } = all;
  const statusCopy = all.shared.dropInStatus;
  const marks = useDropInAttendanceMarks({ locale, sectionId, initial: bookings });
  return (
    <section className="mt-4 space-y-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] p-3">
      <h3 className="text-sm font-semibold text-[var(--color-foreground)]">{copy.title}</h3>
      <p className="text-xs text-[var(--color-muted-foreground)]">{copy.lead}</p>
      <p className="text-xs text-[var(--color-muted-foreground)]">{copy.teacherHint}</p>
      <BundleSetupFeedback error={marks.error} errors={errors} />
            <ul className="space-y-2">
        {marks.rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {row.personName} · {formatBundleDate(row.classDate, locale)} · {statusCopy[row.status]}
            </span>
            {row.status === "paid" || row.status === "attended" || row.status === "absent" ? (
              <div className="flex gap-2">
                {row.status !== "attended" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={marks.busy}
                    className="min-h-11"
                    onClick={() => void marks.mark(row, "attended")}
                  >
                    <UserCheck className="h-4 w-4" aria-hidden />
                    {copy.markAttended}
                  </Button>
                ) : null}
                {row.status !== "absent" ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={marks.busy}
                    className="min-h-11"
                    onClick={() => void marks.mark(row, "absent")}
                  >
                    <UserX className="h-4 w-4" aria-hidden />
                    {copy.markAbsent}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
