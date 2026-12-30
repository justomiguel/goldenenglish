// REGRESSION CHECK: Changing month selection may affect quotes because the first month with a class is billed.
import { describe, expect, it } from "vitest";
import {
  bundleMonthKey,
  bundleSectionActiveIn,
  compareBundleMonths,
  listBundleMonths,
  pickBundleMonth,
  resolveBundleToday,
} from "@/lib/billing/bundlePricing/bundleMonths";
import { bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

const s = bundleSection("a");

describe("bundleMonths", () => {
  it("lists months across a year end", () => {
    expect(listBundleMonths("2026-11-10", "2027-01-05")).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
    expect(listBundleMonths("", "2027-01-05")).toEqual([]);
  });

  it("checks activity in a month", () => {
    expect(bundleSectionActiveIn(s, { year: 2027, month: 2 })).toBe(true);
    expect(bundleSectionActiveIn(s, { year: 2027, month: 3 })).toBe(false);
    expect(bundleSectionActiveIn(s, { year: 2026, month: 12 })).toBe(false);
  });

  it("picks the first month before the start, also many months ahead", () => {
    expect(pickBundleMonth([s], "2026-09-01")).toEqual({ year: 2027, month: 1 });
  });

  it("picks the current month while classes remain", () => {
    expect(pickBundleMonth([s], "2027-01-20")).toEqual({ year: 2027, month: 1 });
  });

  it("moves to the next month when no class remains", () => {
    expect(pickBundleMonth([s], "2027-01-27")).toEqual({ year: 2027, month: 2 });
  });

  it("keeps the last month when a class remains", () => {
    expect(pickBundleMonth([s], "2027-02-22")).toEqual({ year: 2027, month: 2 });
  });

  it("returns null when nothing remains", () => {
    expect(pickBundleMonth([s], "2027-02-23")).toBeNull();
    expect(pickBundleMonth([], "2027-01-01")).toBeNull();
  });

  it("treats a section without slots as open until its end", () => {
    expect(pickBundleMonth([bundleSection("b", { slots: [] })], "2027-01-31")).toEqual({
      year: 2027,
      month: 1,
    });
  });

  it("reads today in the institute time zone", () => {
    const now = new Date("2027-02-01T01:00:00Z");
    expect(resolveBundleToday(now, "America/Santiago")).toBe("2027-01-31");
    expect(resolveBundleToday(now, "bad/zone")).toBe("2027-02-01");
  });

  it("compares and keys months", () => {
    expect(bundleMonthKey({ year: 2027, month: 2 })).toBe("2027-02");
    expect(compareBundleMonths({ year: 2027, month: 2 }, { year: 2027, month: 1 })).toBe(1);
  });
});
