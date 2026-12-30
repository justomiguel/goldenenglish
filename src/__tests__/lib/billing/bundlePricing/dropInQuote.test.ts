// REGRESSION CHECK: Changing drop-in dates may affect bookings because only real class dates are valid.
import { describe, expect, it } from "vitest";
import {
  buildDropInQuote,
  canMoveDropIn,
  listDropInDates,
} from "@/lib/billing/bundlePricing/dropInQuote";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

const plan = bundlePlanFixture();
const base = { plan, sectionId: "w1", classDate: "2027-01-11", today: "2026-12-30" };
const code = (over: Partial<Parameters<typeof buildDropInQuote>[0]>) => {
  const r = buildDropInQuote({ ...base, ...over });
  return r.ok ? "ok" : r.code;
};

describe("dropInQuote", () => {
  it("lists future class dates inside the section range", () => {
    const dates = listDropInDates(bundleSection("a"), "2026-12-30");
    expect(dates[0]).toBe("2027-01-04");
    expect(dates.at(-1)).toBe("2027-02-22");
    expect(dates).toHaveLength(8);
    expect(listDropInDates(bundleSection("a"), "2027-02-10")).toEqual(["2027-02-15", "2027-02-22"]);
    expect(listDropInDates(bundleSection("a", { slots: [] }), "2027-01-01")).toEqual([]);
  });

  it("builds a quote for one class", () => {
    const r = buildDropInQuote(base);
    expect(r.ok && r.quote).toMatchObject({
      kind: "drop_in",
      status: "priced",
      amountDue: 9000,
      year: 2027,
      month: 1,
      classDate: "2027-01-11",
    });
  });

  it("rejects bad requests", () => {
    expect(code({ plan: bundlePlanFixture({ isActive: false }) })).toBe("bundle_not_available");
    expect(code({ sectionId: "x" })).toBe("bundle_cohort_mix");
    expect(code({ plan: bundlePlanFixture({ dropInAmount: null }) })).toBe(
      "drop_in_unavailable",
    );
    const off = bundlePlanFixture({ sections: [bundleSection("w1", { dropInEnabled: false })] });
    expect(code({ plan: off })).toBe("drop_in_unavailable");
    expect(code({ classDate: "2027-01-12" })).toBe("drop_in_date_invalid");
    expect(code({ classDate: "2026-12-28" })).toBe("drop_in_date_invalid");
    expect(code({ notes: "x".repeat(501) })).toBe("bundle_notes_too_long");
  });

  it("limits status moves", () => {
    expect(canMoveDropIn("paid", "attended")).toBe(true);
    expect(canMoveDropIn("attended", "absent")).toBe(true);
    expect(canMoveDropIn("pending_payment", "attended")).toBe(false);
    expect(canMoveDropIn("pending_payment", "cancelled")).toBe(true);
    expect(canMoveDropIn("cancelled", "paid")).toBe(false);
  });
});
