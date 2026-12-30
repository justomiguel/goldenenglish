"use client";

import { useState } from "react";
import { saveBundleInclusionsAction } from "@/app/[locale]/dashboard/admin/academic/bundlePlanActions";
import { useBundleMutation } from "@/hooks/useBundleMutation";
import type { BundleSection } from "@/types/bundlePricing";

export function useBundleInclusions({
  locale,
  cohortId,
  sections,
}: {
  locale: string;
  cohortId: string;
  sections: BundleSection[];
}) {
  const mutation = useBundleMutation("bundle.saveInclusions");
  const [sectionId, setSectionId] = useState(
    (sections.find((s) => s.includedSectionIds.length > 0) ?? sections[0])?.id ?? "",
  );
  const [draft, setDraft] = useState<string[] | null>(null);
  const includedIds = draft ?? sections.find((s) => s.id === sectionId)?.includedSectionIds ?? [];

  function selectSection(next: string) {
    mutation.reset();
    setSectionId(next);
    setDraft(null);
  }

  function toggle(id: string) {
    mutation.reset();
    setDraft(includedIds.includes(id) ? includedIds.filter((x) => x !== id) : [...includedIds, id]);
  }

  async function save() {
    await mutation.save(() => saveBundleInclusionsAction({ locale, cohortId, sectionId, includedIds }));
  }

  return {
    sectionId,
    includedIds,
    selectSection,
    toggle,
    error: mutation.error,
    saved: mutation.saved,
    busy: mutation.busy,
    save,
  };
}
