// REGRESSION CHECK: each picker row explains why it is disabled and lists every slot.
import { describe, expect, it } from "vitest";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";
import { buildBundlePickerGroups } from "@/lib/billing/bundlePricing/bundlePickerRows";
import en from "@/dictionaries/en.json";

const copy = en.bundlePricing.picker;
const base = bundlePlanFixture();
const plan = bundlePlanFixture({
  sections: [
    ...base.sections,
    bundleSection("two", {
      slots: [
        { dayOfWeek: 6, startTime: "09:00", endTime: "10:00" },
        { dayOfWeek: 0, startTime: "09:00", endTime: "10:00" },
      ],
    }),
    bundleSection("none", { slots: [] }),
  ],
});
const offeredIds = ["w1", "t1", "two", "none"];
const build = (selectedIds: string[], mode: "monthly" | "drop_in" = "monthly", lockedSectionId: string | null = null) =>
  buildBundlePickerGroups({
    state: { plan, selectedIds, lockedSectionId, fullIds: new Set() },
    mode,
    options: [...offeredIds, "x"].map((id) => ({ id, label: id })),
    offeredIds,
    dropInIds: new Set(["w1"]),
    locale: "en",
    copy,
  });

describe("buildBundlePickerGroups", () => {
  it("builds day groups, inclusions, and other periods", () => {
    const groups = build(["t1"]);
    expect(groups.map((g) => g.title)).toEqual(["Monday", "Thursday", "Friday", "Saturday", copy.noSchedule, copy.otherPeriod]);
    const rows = groups.flatMap((g) => g.rows);
    expect(rows[0]).toMatchObject({ schedule: "10:00–11:00", checked: false, disabled: false, note: null });
    expect(rows[1]).toMatchObject({ id: "w4", checked: true, disabled: true, note: copy.includedLocked });
    expect(rows[3].schedule).toBe("Saturday 09:00–10:00 · Sunday 09:00–10:00");
    expect(rows[5]).toMatchObject({ id: "x", note: copy.mixBlocked });
  });
  it("limits drop-in rows", () => {
    expect(build([], "drop_in").flatMap((g) => g.rows)).toMatchObject([{ id: "w1", disabled: false }]);
    expect(build(["w1"], "drop_in", "w1")[0].rows[0]).toMatchObject({ disabled: true, note: copy.lockedSection });
  });
});
