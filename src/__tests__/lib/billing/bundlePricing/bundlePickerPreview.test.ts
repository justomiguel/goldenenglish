// REGRESSION CHECK: the preview uses the same engine as the server and shows review at once.
import { describe, expect, it } from "vitest";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { previewBundlePicker } from "@/lib/billing/bundlePricing/bundlePickerPreview";

const base = { plan: bundlePlanFixture(), today: "2026-12-30", mode: "monthly" as const, sectionIds: ["w1", "w2"] };

describe("previewBundlePicker", () => {
  it("prices a monthly selection with its rules", () => {
    const p = previewBundlePicker(base);
    expect(p).toMatchObject({ kind: "quote", quote: { amountDue: 48000 }, rules: [{ units: 2 }] });
  });
  it("shows review without notes", () => {
    expect(previewBundlePicker({ ...base, discountRequested: true })).toMatchObject({
      quote: { status: "needs_review" },
      rules: [],
    });
  });
  it("covers empty, pending, drop-in, and error states", () => {
    const drop = { ...base, mode: "drop_in" as const, sectionIds: ["w1"] };
    expect(previewBundlePicker({ ...base, sectionIds: [] })).toEqual({ kind: "empty" });
    expect(previewBundlePicker(drop)).toEqual({ kind: "drop_in_pending" });
    expect(previewBundlePicker({ ...drop, classDate: "2027-01-04" })).toMatchObject({ quote: { amountDue: 9000 } });
    expect(previewBundlePicker({ ...drop, classDate: "2027-01-05" })).toEqual({ kind: "error", code: "drop_in_date_invalid" });
    expect(previewBundlePicker({ ...base, today: "2027-06-01" })).toEqual({ kind: "error", code: "bundle_no_month_left" });
  });
});
