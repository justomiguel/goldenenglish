import type { BundlePickerMode } from "@/lib/billing/bundlePricing/bundlePickerPreview";
import {
  bundleToggleBlock,
  groupBundleSectionsByWeekday,
  planSectionIds,
  sortedBundleSlots,
  type BundleSelectionState,
  type BundleToggleBlock,
} from "@/lib/billing/bundlePricing/bundlePickerSelection";
import type { BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import { formatBundleWeekday } from "@/lib/billing/bundlePricing/formatBundleDate";
import { includedBundleSectionIds } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import type { BundleSection } from "@/types/bundlePricing";

export type BundlePickerRow = {
  id: string;
  name: string;
  schedule: string;
  checked: boolean;
  disabled: boolean;
  note: string | null;
};
export type BundlePickerGroup = { key: string; title: string; rows: BundlePickerRow[] };

export type BundlePickerOption = { id: string; label: string; hasOpenSeat?: boolean };

type Copy = BundleRegisterCopy["picker"];

function blockNote(block: BundleToggleBlock | null, copy: Copy): string | null {
  const notes: Record<BundleToggleBlock, string> = {
    mix: copy.mixBlocked,
    overlap: copy.overlapBlocked,
    included: copy.includedLocked,
    locked: copy.lockedSection,
    full: copy.full,
  };
  return block ? notes[block] : null;
}

function scheduleOf(section: BundleSection, locale: string, copy: Copy): string {
  const slots = sortedBundleSlots(section);
  return slots
    .map((slot) =>
      fillBundleCopy(copy.scheduleLine, {
        day: slots.length > 1 ? formatBundleWeekday(slot.dayOfWeek, locale) : "",
        start: slot.startTime.slice(0, 5),
        end: slot.endTime.slice(0, 5),
      }).trim(),
    )
    .join(" · ");
}

export function buildBundlePickerGroups(input: {
  state: BundleSelectionState;
  mode: BundlePickerMode;
  options: BundlePickerOption[];
  offeredIds: string[];
  dropInIds: ReadonlySet<string>;
  locale: string;
  copy: Copy;
}): BundlePickerGroup[] {
  const { state, mode, locale, copy } = input;
  const { plan, selectedIds, lockedSectionId } = state;
  const dropIn = mode === "drop_in";
  const included = dropIn ? new Set<string>() : includedBundleSectionIds(plan, selectedIds);
  const offered = new Set(input.offeredIds);
  const visible = plan.sections.filter((s) =>
    dropIn ? input.dropInIds.has(s.id) : offered.has(s.id) || included.has(s.id),
  );
  const row = (id: string, name: string, schedule: string): BundlePickerRow => {
    const block: BundleToggleBlock | null = !dropIn
      ? bundleToggleBlock(state, id)
      : lockedSectionId
        ? "locked"
        : null;
    return {
      id,
      name,
      schedule,
      checked: selectedIds.includes(id) || included.has(id),
      disabled: block != null,
      note: blockNote(block, copy),
    };
  };
  const groups: BundlePickerGroup[] = groupBundleSectionsByWeekday(visible).map((group) => ({
    key: String(group.dayOfWeek),
    title: group.dayOfWeek == null ? copy.noSchedule : formatBundleWeekday(group.dayOfWeek, locale),
    rows: group.sections.map((s) => row(s.id, s.name, scheduleOf(s, locale, copy))),
  }));
  const inPlan = planSectionIds(plan);
  const others = dropIn ? [] : input.options.filter((o) => !inPlan.has(o.id));
  if (others.length > 0) {
    groups.push({ key: "other", title: copy.otherPeriod, rows: others.map((o) => row(o.id, o.label, "")) });
  }
  return groups;
}
