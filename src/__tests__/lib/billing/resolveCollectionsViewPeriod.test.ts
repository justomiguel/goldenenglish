/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundlePlanRef = vi.fn();
const loadBundleCharges = vi.fn();
const optionalBundleClient = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundlePlan", () => ({
  loadBundlePlanRef: (...args: unknown[]) => loadBundlePlanRef(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/optionalBundleClient", () => ({
  optionalBundleClient: (...args: unknown[]) => optionalBundleClient(...args),
}));

import {
  collectionsTodayMonth,
  parseCollectionsYear,
  resolveCollectionsViewPeriod,
} from "@/lib/billing/resolveCollectionsViewPeriod";

// REGRESSION CHECK: a future bundle year must not mark January as overdue.

function supabaseWithStart(startsOn: string | null) {
  return {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: startsOn ? [{ id: "sec-1", starts_on: startsOn, cohort_id: "c-bundle" }] : [],
        error: null,
      }),
      maybeSingle: vi.fn().mockResolvedValue({
        data: startsOn ? { starts_on: startsOn, cohort_id: "c-bundle" } : null,
        error: null,
      }),
    })),
  };
}

describe("parseCollectionsYear", () => {
  it("keeps a valid year and falls back when the value is missing or out of range", () => {
    expect(parseCollectionsYear("2027", 2026)).toBe(2027);
    expect(parseCollectionsYear(undefined, 2026)).toBe(2026);
    expect(parseCollectionsYear("nope", 2026)).toBe(2026);
    expect(parseCollectionsYear("1999", 2026)).toBe(2026);
  });
});

describe("collectionsTodayMonth", () => {
  it("uses month 0 for a later bundle year and 12 for a later non-bundle year", () => {
    expect(
      collectionsTodayMonth({
        shownYear: 2027,
        calendarYear: 2026,
        calendarMonth: 12,
        bundleCohort: true,
      }),
    ).toBe(0);
    expect(
      collectionsTodayMonth({
        shownYear: 2027,
        calendarYear: 2026,
        calendarMonth: 12,
        bundleCohort: false,
      }),
    ).toBe(12);
  });

  it("keeps the calendar month in the current year and 12 in a past year", () => {
    expect(
      collectionsTodayMonth({
        shownYear: 2026,
        calendarYear: 2026,
        calendarMonth: 12,
        bundleCohort: true,
      }),
    ).toBe(12);
    expect(
      collectionsTodayMonth({
        shownYear: 2025,
        calendarYear: 2026,
        calendarMonth: 12,
        bundleCohort: true,
      }),
    ).toBe(12);
  });
});

describe("resolveCollectionsViewPeriod", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    optionalBundleClient.mockResolvedValue(null);
    loadBundlePlanRef.mockResolvedValue({ id: "plan", cohortId: "c-bundle", isActive: true });
    loadBundleCharges.mockResolvedValue(
      indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu",
          sectionId: "sec-1",
          year: 2027,
          month: 1,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    );
  });
  afterEach(() => vi.useRealTimers());

  it("defaults a bundle cohort with no year to the charge year and marks no month overdue", async () => {
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2027-01-04") as never,
      cohortId: "c-bundle",
    });
    expect(period).toEqual({ year: 2027, todayMonth: 0 });
  });

  it("uses the cohort start year when the bundle cohort has no charges yet", async () => {
    loadBundleCharges.mockResolvedValue(indexBundleCharges(["sec-1"], "CLP", []));
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2027-01-04") as never,
      sectionId: "sec-1",
    });
    expect(period).toEqual({ year: 2027, todayMonth: 0 });
  });

  it("keeps an explicit year and still uses month 0 for a later bundle year", async () => {
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2027-01-04") as never,
      explicitYear: "2027",
      cohortId: "c-bundle",
    });
    expect(period).toEqual({ year: 2027, todayMonth: 0 });
  });

  it("keeps the current year and month 12 for a non-bundle cohort", async () => {
    loadBundlePlanRef.mockResolvedValue({ id: "plan", cohortId: "c-bundle", isActive: true });
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2026-03-01") as never,
      cohortId: "c-other",
    });
    expect(period).toEqual({ year: 2026, todayMonth: 12 });
  });

  it("falls back to the calendar year when the plan lookup fails", async () => {
    loadBundlePlanRef.mockRejectedValue(new Error("no admin"));
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2027-01-04") as never,
      cohortId: "c-bundle",
    });
    expect(period).toEqual({ year: 2026, todayMonth: 12 });
  });

  it("keeps the calendar year when the bundle plan is not active", async () => {
    loadBundlePlanRef.mockResolvedValue({ id: "plan", cohortId: "c-bundle", isActive: false });
    const period = await resolveCollectionsViewPeriod({
      supabase: supabaseWithStart("2027-01-04") as never,
      cohortId: "c-bundle",
    });
    expect(period).toEqual({ year: 2026, todayMonth: 12 });
  });
});
