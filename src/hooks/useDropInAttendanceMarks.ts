"use client";

import { useState } from "react";
import { markDropInAttendanceAction } from "@/app/[locale]/dashboard/teacher/sections/dropInAttendanceActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { DropInBooking, DropInStatus } from "@/types/bundlePricing";

export function useDropInAttendanceMarks({
  locale,
  sectionId,
  initial,
}: {
  locale: string;
  sectionId: string;
  initial: DropInBooking[];
}) {
  const mutation = useBundleMutation("bundle.markDropIn");
  const [marked, setMarked] = useState<Record<string, DropInStatus>>({});
  const rows = initial.map((row) => ({ ...row, status: marked[row.id] ?? row.status }));

  async function mark(booking: DropInBooking, to: "attended" | "absent") {
    const ok = await mutation.save(() =>
      markDropInAttendanceAction({ locale, bookingId: booking.id, sectionId, to }),
    );
    if (ok) setMarked((prev) => ({ ...prev, [booking.id]: to }));
  }

  return { rows, error: mutation.error, busy: mutation.busy, mark };
}
