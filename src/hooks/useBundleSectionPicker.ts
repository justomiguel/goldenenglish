"use client";

import { useState } from "react";
import { previewBundlePicker, type BundlePickerMode } from "@/lib/billing/bundlePricing/bundlePickerPreview";
import { buildBundlePickerGroups, type BundlePickerOption } from "@/lib/billing/bundlePricing/bundlePickerRows";
import {
  dropInBundleSectionIds,
  offeredPlanSectionIds,
  seedBundleSelection,
  toggleBundleSection,
} from "@/lib/billing/bundlePricing/bundlePickerSelection";
import type { BundleRegisterFormContext } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { listDropInDates } from "@/lib/billing/bundlePricing/dropInQuote";

export function useBundleSectionPicker(input: {
  context: BundleRegisterFormContext;
  locale: string;
  options: BundlePickerOption[];
  selectedIds: string[];
  lockedSectionId: string | null;
  onSelectedIdsChange: (ids: string[]) => void;
}) {
  const { plan, today, copy } = input.context;
  const { options, lockedSectionId } = input;
  const optionIds = options.map((o) => o.id);
  const allIds = lockedSectionId ? [lockedSectionId, ...optionIds] : optionIds;
  const offeredIds = offeredPlanSectionIds(plan, allIds);
  const fullIds = new Set(options.filter((o) => o.hasOpenSeat === false).map((o) => o.id));
  const dropInIds = dropInBundleSectionIds(plan, offeredIds, today);
  const hasOtherPeriods = optionIds.some((id) => !offeredIds.includes(id));

  const [mode, setModeState] = useState<BundlePickerMode>("monthly");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState(false);
  const [classDate, setClassDate] = useState("");
  const [chosen, setChosen] = useState(() =>
    seedBundleSelection({
      allowedIds: allIds.filter((id) => !fullIds.has(id)),
      selectedIds: input.selectedIds,
      lockedSectionId,
    }),
  );

  const state = { plan, selectedIds: chosen, lockedSectionId, fullIds };
  const usesPlan = chosen.some((id) => offeredIds.includes(id));
  const dropIn = mode === "drop_in";
  const allowDiscountRequest = plan.allowDiscountRequest && !dropIn;
  const discountRequested = allowDiscountRequest && discount;
  const dropInSection = dropIn ? plan.sections.find((s) => s.id === chosen[0]) : undefined;
  const preview = previewBundlePicker({
    plan,
    today,
    sectionIds: usesPlan ? chosen : [],
    mode,
    classDate,
    discountRequested,
  });

  function commit(next: string[]) {
    setChosen(next);
    input.onSelectedIdsChange(next);
  }

  function toggle(sectionId: string) {
    if (!dropIn) return commit(toggleBundleSection(state, sectionId));
    if (lockedSectionId || !dropInIds.has(sectionId)) return;
    setClassDate("");
    commit([sectionId]);
  }

  function setMode(next: BundlePickerMode) {
    if (next === mode) return;
    setModeState(next);
    setClassDate("");
    if (next === "drop_in") commit(chosen.filter((id) => dropInIds.has(id)).slice(0, 1));
  }

  return {
    data: {
      mode,
      notes,
      discountRequested,
      allowDiscountRequest,
      classDate,
      dates: dropInSection ? listDropInDates(dropInSection, today) : [],
      dropInAvailable: lockedSectionId ? dropInIds.has(lockedSectionId) : dropInIds.size > 0,
      groups: buildBundlePickerGroups({
        state,
        mode,
        options,
        offeredIds,
        dropInIds,
        locale: input.locale,
        copy: copy.picker,
      }),
      selectedIds: chosen,
      count: preview.kind === "quote" ? preview.quote.lines.length : chosen.length,
      usesPlan,
      // An empty choice reaches the server as a bundle request, so it cannot become a free lead.
      bundleFormPresent: usesPlan || dropIn || !hasOtherPeriods,
      preview,
    },
    handlers: { toggle, setMode, setNotes, setDiscount, setClassDate },
  };
}

export type BundleSectionPickerModel = ReturnType<typeof useBundleSectionPicker>;
