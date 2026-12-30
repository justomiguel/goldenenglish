// REGRESSION CHECK: the picker hook keeps one consistent selection across modes.
import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { useBundleSectionPicker } from "@/hooks/useBundleSectionPicker";
import en from "@/dictionaries/en.json";

const context = {
  plan: bundlePlanFixture(),
  today: "2026-12-30",
  copy: en.bundlePricing,
  contact: { email: "", phone: "" },
  offeredPlanSectionIds: ["w1", "w2", "t1"],
};

function setup(ids = ["w1", "w2", "t1"], lockedSectionId: string | null = null) {
  const onSelectedIdsChange = vi.fn();
  const hook = renderHook(() =>
    useBundleSectionPicker({
      context,
      locale: "en",
      options: ids.map((id) => ({ id, label: id, hasOpenSeat: id !== "full" })),
      selectedIds: ["full"],
      lockedSectionId,
      onSelectedIdsChange,
    }),
  );
  const run = (fn: (h: ReturnType<typeof useBundleSectionPicker>["handlers"]) => void) =>
    act(() => fn(hook.result.current.handlers));
  return { data: () => hook.result.current.data, run, onSelectedIdsChange };
}

describe("useBundleSectionPicker", () => {
  it("counts inclusions, switches modes, and drops the discount for a drop-in", () => {
    const { data, run, onSelectedIdsChange } = setup();
    expect(data()).toMatchObject({ selectedIds: [], bundleFormPresent: true, usesPlan: false });
    run((h) => h.toggle("t1"));
    expect(onSelectedIdsChange).toHaveBeenCalledWith(["t1"]);
    expect(data().count).toBe(2);
    run((h) => h.toggle("w1"));
    run((h) => h.setDiscount(true));
    run((h) => h.setNotes("why"));
    expect(data().discountRequested).toBe(true);
    run((h) => h.setMode("monthly"));
    run((h) => h.setMode("drop_in"));
    expect(data()).toMatchObject({ selectedIds: ["t1"], discountRequested: false });
    run((h) => h.toggle("w2"));
    run((h) => h.toggle("nope"));
    expect(data().dates[0]).toBe("2027-01-05");
    run((h) => h.setClassDate("2027-01-05"));
    expect(data().preview).toMatchObject({ quote: { amountDue: 9000 } });
    run((h) => h.setMode("monthly"));
    expect(data()).toMatchObject({ selectedIds: ["w2"], classDate: "" });
  });

  it("leaves other periods on the old path", () => {
    const { data, run } = setup(["w1", "x", "full"]);
    expect(data().bundleFormPresent).toBe(false);
    run((h) => h.toggle("x"));
    expect(data()).toMatchObject({ selectedIds: ["x"], count: 1, preview: { kind: "empty" } });
    run((h) => h.setMode("drop_in"));
    expect(data()).toMatchObject({ selectedIds: [], dates: [], bundleFormPresent: true });
  });

  it("keeps the linked section", () => {
    const { data, run } = setup(["w2"], "w1");
    expect(data().dropInAvailable).toBe(true);
    run((h) => h.setMode("drop_in"));
    run((h) => h.toggle("w2"));
    expect(data().selectedIds).toEqual(["w1"]);
  });
});
