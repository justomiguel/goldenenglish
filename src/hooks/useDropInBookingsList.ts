"use client";

import { useState } from "react";
import { listDropInBookingsAction } from "@/app/[locale]/dashboard/admin/academic/dropInBookingActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import { useDropInMoves } from "@/hooks/useDropInMoves";
import type { DropInBookingsPage } from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import type { DropInStatus } from "@/types/bundlePricing";

type Filters = { sectionId: string; status: DropInStatus | ""; classDate: string };
const NO_FILTERS: Filters = { sectionId: "", status: "", classDate: "" };

export function useDropInBookingsList({
  locale,
  cohortId,
  initial,
}: {
  locale: string;
  cohortId: string;
  initial: DropInBookingsPage;
}) {
  const loader = useBundleMutation("bundle.listDropIn");
  const [loaded, setLoaded] = useState<DropInBookingsPage | null>(null);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [applied, setApplied] = useState<Filters>(NO_FILTERS);
  const page = loaded ?? initial;

  async function fetchPage(next: Filters, nextPage: number) {
    const result = await loader.load(() =>
      listDropInBookingsAction({
        cohortId,
        sectionId: next.sectionId || null,
        status: next.status || null,
        classDate: next.classDate || null,
        page: nextPage,
      }),
    );
    if (!result) return;
    setApplied(next);
    setLoaded(result.page);
  }

  const moves = useDropInMoves(locale, () => fetchPage(applied, page.page));

  function load(next: Filters, nextPage: number) {
    moves.clearError();
    return fetchPage(next, nextPage);
  }

  return {
    page,
    filters,
    setFilter: (patch: Partial<Filters>) => setFilters((prev) => ({ ...prev, ...patch })),
    apply: () => load(filters, 1),
    goTo: (nextPage: number) => load(applied, nextPage),
    error: moves.error ?? loader.error,
    busy: moves.busy || loader.busy,
    moves,
  };
}
