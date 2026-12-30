// REGRESSION CHECK: the picker blocks overlaps and mixed periods, and drops included sections with their program.
import { describe, expect, it } from "vitest";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";
import {
  bundlePickerApplies,
  bundleToggleBlock,
  dropInBundleSectionIds,
  filterTrialPlanSections,
  groupBundleSectionsByWeekday,
  offeredPlanSectionIds,
  seedBundleSelection,
  toggleBundleSection,
} from "@/lib/billing/bundlePricing/bundlePickerSelection";

const slot = (dayOfWeek: number, startTime: string) => ({ dayOfWeek, startTime, endTime: "23:00" });
const base = bundlePlanFixture();
const plan = bundlePlanFixture({
  sections: [
    ...base.sections,
    bundleSection("clash", { slots: [slot(1, "10:00")] }),
    bundleSection("old", { archived: true }),
    bundleSection("nodrop", { dropInEnabled: false, slots: [] }),
  ],
});
const state = (selectedIds: string[], lockedSectionId: string | null = null) => ({
  plan,
  selectedIds,
  lockedSectionId,
  fullIds: new Set(["w5"]),
});

describe("bundlePickerSelection", () => {
  it("applies only to offered sections of an active plan", () => {
    expect(bundlePickerApplies(plan, ["w1"])).toBe(true);
    expect(bundlePickerApplies(plan, ["old", "x"])).toBe(false);
    expect(bundlePickerApplies(null, ["w1"])).toBe(false);
    expect(bundlePickerApplies({ ...plan, isActive: false }, ["w1"])).toBe(false);
    expect(offeredPlanSectionIds(plan, ["w1", "w1", "x"])).toEqual(["w1"]);
    expect(filterTrialPlanSections(["w1", "x"], plan, "trial")).toEqual(["x"]);
    expect(filterTrialPlanSections(["w1"], plan, "reserve")).toEqual(["w1"]);
  });

  it("groups by first weekday, Monday first, unscheduled last", () => {
    const groups = groupBundleSectionsByWeekday([
      bundleSection("sun", { slots: [slot(0, "09:00")] }),
      bundleSection("none2", { slots: [] }),
      bundleSection("late", { slots: [slot(1, "18:00")] }),
      bundleSection("none1", { slots: [] }),
      bundleSection("early", { slots: [slot(3, "08:00"), slot(1, "09:00")] }),
    ]);
    expect(groups.map((g) => [g.dayOfWeek, g.sections.map((s) => s.id)])).toEqual([
      [1, ["early", "late"]],
      [0, ["sun"]],
      [null, ["none1", "none2"]],
    ]);
  });

  it("offers drop-ins only where a date is left", () => {
    expect([...dropInBundleSectionIds(plan, ["w1", "nodrop"], "2026-12-30")]).toEqual(["w1"]);
    expect(dropInBundleSectionIds(plan, ["w1"], "2027-03-01").size).toBe(0);
    expect(dropInBundleSectionIds({ ...plan, dropInAmount: null }, ["w1"], "2026-12-30").size).toBe(0);
  });

  it("seeds only allowed ids and keeps the linked section first", () => {
    expect(seedBundleSelection({ allowedIds: ["w1"], selectedIds: ["__x", "w1"], lockedSectionId: null })).toEqual(["w1"]);
    expect(seedBundleSelection({ allowedIds: ["w1"], selectedIds: ["w1"], lockedSectionId: "w2" })).toEqual(["w2", "w1"]);
  });

  it("explains each block", () => {
    expect(bundleToggleBlock(state(["w1"], "w1"), "w1")).toBe("locked");
    expect(bundleToggleBlock(state(["t1"]), "w4")).toBe("included");
    expect(bundleToggleBlock(state([]), "w5")).toBe("full");
    expect(bundleToggleBlock(state(["w1"]), "x")).toBe("mix");
    expect(bundleToggleBlock(state(["w1"]), "clash")).toBe("overlap");
    expect(bundleToggleBlock(state(["x"]), "y")).toBeNull();
  });

  it("toggles explicit choices", () => {
    expect(toggleBundleSection(state(["w1"]), "w2")).toEqual(["w1", "w2"]);
    expect(toggleBundleSection(state(["t1"]), "t1")).toEqual([]);
    expect(toggleBundleSection(state(["w1"]), "clash")).toEqual(["w1"]);
  });
});
