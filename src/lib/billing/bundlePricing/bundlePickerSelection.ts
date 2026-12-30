import { findBundleOverlap } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { listDropInDates } from "@/lib/billing/bundlePricing/dropInQuote";
import { includedBundleSectionIds } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import type { SectionScheduleSlot } from "@/types/academics";
import type { BundlePlan, BundleSection } from "@/types/bundlePricing";

export type BundleToggleBlock = "mix" | "overlap" | "included" | "locked" | "full";
export type BundleDayGroup = { dayOfWeek: number | null; sections: BundleSection[] };

export function planSectionIds(plan: BundlePlan): Set<string> {
  return new Set(plan.sections.filter((s) => !s.archived).map((s) => s.id));
}

export function bundlePickerApplies(plan: BundlePlan | null, offeredIds: string[]): boolean {
  if (!plan?.isActive) return false;
  const ids = planSectionIds(plan);
  return offeredIds.some((id) => ids.has(id));
}

export function offeredPlanSectionIds(plan: BundlePlan, offeredIds: string[]): string[] {
  const ids = planSectionIds(plan);
  return [...new Set(offeredIds.filter((id) => ids.has(id)))];
}

export function filterTrialPlanSections(
  offeredIds: string[],
  plan: BundlePlan | null,
  intent: RegisterIntent,
): string[] {
  if (intent !== "trial" || !plan) return offeredIds;
  const ids = planSectionIds(plan);
  return offeredIds.filter((id) => !ids.has(id));
}

/** Monday first, Sunday last. */
const weekRank = (day: number) => (day + 6) % 7;

export function sortedBundleSlots(section: BundleSection): SectionScheduleSlot[] {
  return [...section.slots].sort(
    (a, b) => weekRank(a.dayOfWeek) - weekRank(b.dayOfWeek) || a.startTime.localeCompare(b.startTime),
  );
}

/** Lists each section once, under its first weekday. Sections without a schedule go last. */
export function groupBundleSectionsByWeekday(sections: BundleSection[]): BundleDayGroup[] {
  const keyed = sections.map((section) => ({ section, first: sortedBundleSlots(section)[0] }));
  keyed.sort((a, b) => {
    if (!a.first || !b.first) {
      return Number(!a.first) - Number(!b.first) || a.section.name.localeCompare(b.section.name);
    }
    return (
      weekRank(a.first.dayOfWeek) - weekRank(b.first.dayOfWeek) ||
      a.first.startTime.localeCompare(b.first.startTime) ||
      a.section.name.localeCompare(b.section.name)
    );
  });
  const groups: BundleDayGroup[] = [];
  for (const { section, first } of keyed) {
    const dayOfWeek = first?.dayOfWeek ?? null;
    const last = groups[groups.length - 1];
    if (last && last.dayOfWeek === dayOfWeek) last.sections.push(section);
    else groups.push({ dayOfWeek, sections: [section] });
  }
  return groups;
}

export function dropInBundleSectionIds(plan: BundlePlan, offeredIds: string[], today: string): Set<string> {
  if (!plan.dropInAmount) return new Set();
  const offered = new Set(offeredIds);
  return new Set(
    plan.sections
      .filter((s) => offered.has(s.id) && s.dropInEnabled && !s.archived && listDropInDates(s, today).length > 0)
      .map((s) => s.id),
  );
}

/** The selection holds explicit choices only. The engine adds included sections. */
export function seedBundleSelection(input: {
  allowedIds: string[];
  selectedIds: string[];
  lockedSectionId: string | null;
}): string[] {
  const allowed = new Set(input.allowedIds);
  const chosen = input.selectedIds.filter((id) => allowed.has(id));
  return [...new Set(input.lockedSectionId ? [input.lockedSectionId, ...chosen] : chosen)];
}

export type BundleSelectionState = {
  plan: BundlePlan;
  selectedIds: string[];
  lockedSectionId: string | null;
  fullIds: ReadonlySet<string>;
};

/** Tells why the family cannot change one section. */
export function bundleToggleBlock(state: BundleSelectionState, sectionId: string): BundleToggleBlock | null {
  const { plan, selectedIds, lockedSectionId, fullIds } = state;
  if (sectionId === lockedSectionId) return "locked";
  if (includedBundleSectionIds(plan, selectedIds).has(sectionId)) return "included";
  if (selectedIds.includes(sectionId)) return null;
  if (fullIds.has(sectionId)) return "full";
  const inPlan = planSectionIds(plan);
  const inside = inPlan.has(sectionId);
  if (selectedIds.some((id) => inPlan.has(id) !== inside)) return "mix";
  if (!inside) return null;
  const next = [...selectedIds, sectionId];
  return findBundleOverlap(plan, [...next, ...includedBundleSectionIds(plan, next)]) ? "overlap" : null;
}

export function toggleBundleSection(state: BundleSelectionState, sectionId: string): string[] {
  if (bundleToggleBlock(state, sectionId)) return state.selectedIds;
  return state.selectedIds.includes(sectionId)
    ? state.selectedIds.filter((id) => id !== sectionId)
    : [...state.selectedIds, sectionId];
}
