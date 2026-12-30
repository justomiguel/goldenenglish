"use client";

import { useState } from "react";
import { useDropInMoves } from "@/hooks/useDropInMoves";
import type { DropInBooking, DropInStatus } from "@/types/bundlePricing";

export function useDropInAttendanceStaff({ locale, initial }: { locale: string; initial: DropInBooking[] }) {
  const [moved, setMoved] = useState<Record<string, DropInStatus>>({});
  const moves = useDropInMoves(locale, (booking, to) => setMoved((prev) => ({ ...prev, [booking.id]: to })));
  const rows = initial.map((row) => ({ ...row, status: moved[row.id] ?? row.status }));
  return { rows, moves };
}
