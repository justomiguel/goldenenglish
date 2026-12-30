"use client";

import { useState } from "react";
import { assignBundleSectionsAction } from "@/app/[locale]/dashboard/admin/academic/bundlePlanActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { BundleSection } from "@/types/bundlePricing";

export type BundleSectionDraft = {
  sectionId: string;
  groupId: string | null;
  dropInEnabled: boolean;
};

type Edits = Record<string, Partial<Omit<BundleSectionDraft, "sectionId">>>;

/** Holds only unsaved edits. Other values follow the server after each refresh. */
export function useBundleSectionAssign({
  locale,
  cohortId,
  sections,
}: {
  locale: string;
  cohortId: string;
  sections: BundleSection[];
}) {
  const mutation = useBundleMutation("bundle.assignSections");
  const [edits, setEdits] = useState<Edits>({});
  const [savedOn, setSavedOn] = useState<BundleSection[] | null>(null);
  // Saved edits stay visible until the refreshed sections arrive.
  const open = savedOn === sections || savedOn === null ? edits : {};
  const rows: BundleSectionDraft[] = sections
    .filter((s) => !s.archived)
    .map((s) => ({
      sectionId: s.id,
      groupId: s.groupId,
      dropInEnabled: s.dropInEnabled,
      ...open[s.id],
    }));

  function patch(sectionId: string, next: Partial<BundleSectionDraft>) {
    mutation.reset();
    setSavedOn(null);
    setEdits({ ...open, [sectionId]: { ...open[sectionId], ...next } });
  }

  async function save() {
    const changed = rows.filter((row) => open[row.sectionId]);
    const ok = await mutation.save(() => assignBundleSectionsAction({ locale, cohortId, rows: changed }));
    if (ok) setSavedOn(sections);
  }

  return { rows, patch, error: mutation.error, saved: mutation.saved, busy: mutation.busy, save };
}
