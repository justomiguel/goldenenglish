import { describe, expect, it } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import {
  BUNDLE_CHARGE_COLUMNS,
  BUNDLE_GROUP_COLUMNS,
  BUNDLE_QUOTE_COLUMNS,
  buildBundleSnapshot,
  bundleChargeToRow,
  bundleQuoteToRow,
  mapBundleCharge,
  mapBundleGroup,
  mapBundleQuote,
  mapBundleSection,
  parseBundleLines,
  parseBundleTiers,
  readBundleMarker,
} from "@/lib/billing/bundlePricing/bundleRows";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: snapshot markers and quote rows must round-trip without inventing amounts.

function draft() {
  const result = buildBundleQuote({
    plan: bundlePlanFixture(),
    sectionIds: ["w1", "w2"],
    today: "2026-12-30",
  });
  if (!result.ok) throw new Error(result.code);
  return result.quote;
}

describe("bundleRows", () => {
  it("exports the stored column lists", () => {
    expect(BUNDLE_QUOTE_COLUMNS).toContain("registration_id");
    expect(BUNDLE_CHARGE_COLUMNS).toContain("student_id");
    expect(BUNDLE_GROUP_COLUMNS).toContain("count_unit");
  });

  it("parses lines and drops items without a section id", () => {
    expect(parseBundleLines(null)).toEqual([]);
    expect(
      parseBundleLines([
        { sectionId: "w1", sectionName: "W1", amount: "12", state: "priced" },
        { sectionName: "skip" },
        { sectionId: "w2", amount: "nope", state: "included" },
        { sectionId: "w3", state: "other" },
      ]),
    ).toEqual([
      { sectionId: "w1", sectionName: "W1", amount: 12, state: "priced" },
      { sectionId: "w2", sectionName: "", amount: 0, state: "included" },
      { sectionId: "w3", sectionName: "", amount: 0, state: "needs_review" },
    ]);
  });

  it("parses only positive integer tiers with a non-negative amount", () => {
    expect(parseBundleTiers("x")).toEqual([]);
    expect(
      parseBundleTiers([
        { units: 1, amount: 10 },
        { units: 1.5, amount: 10 },
        { units: 0, amount: 10 },
        { units: 2, amount: -1 },
        { units: 3, amount: 0 },
      ]),
    ).toEqual([
      { units: 1, amount: 10 },
      { units: 3, amount: 0 },
    ]);
  });

  it("reads a snapshot marker and ignores a snapshot without one", () => {
    expect(readBundleMarker(null)).toBeNull();
    expect(readBundleMarker({ bundle: "no" })).toBeNull();
    expect(
      readBundleMarker({
        bundle: { kind: "drop_in", status: "priced", year: 2027, month: 1, lines: [], classDate: "2027-01-11" },
      }),
    ).toMatchObject({ kind: "drop_in", status: "priced", classDate: "2027-01-11" });
    expect(readBundleMarker({ bundle: { status: "other", year: "x" } })).toMatchObject({
      kind: "bundle",
      status: "unquoted",
      year: 0,
      month: 0,
      classDate: null,
    });
  });

  it("builds a join-package snapshot from a quote", () => {
    const quote = draft();
    const snap = buildBundleSnapshot(quote, "2026-12-30T15:00:00.000Z");
    expect(snap).toMatchObject({
      kind: "join_package",
      mode: "per_section",
      currency: "CLP",
      total: quote.amountDue,
      capturedAt: "2026-12-30T15:00:00.000Z",
    });
    expect(snap.tuition).toHaveLength(2);
    expect(snap.bundle.kind).toBe("bundle");
    const included = buildBundleSnapshot(
      { ...quote, lines: [{ ...quote.lines[0], amount: 0, state: "included" }] },
      "now",
    );
    expect(included.tuition).toEqual([]);
  });

  it("maps group, section, quote, and charge rows", () => {
    expect(
      mapBundleGroup({
        id: "g",
        name: "G",
        description: "d",
        role: "program",
        count_unit: "section",
        tiers: [{ units: 1, amount: 10 }],
        addon_amount: "5",
        review_with_other_programs: true,
      }),
    ).toMatchObject({ role: "program", unit: "section", addonAmount: 5, reviewWithOtherPrograms: true });
    expect(mapBundleGroup({ id: "a", name: "A", role: "x", count_unit: "x", tiers: [] })).toMatchObject({
      role: "addon",
      unit: "weekly_slot",
      description: null,
      addonAmount: null,
    });

    const section = mapBundleSection(
      {
        id: "w1",
        name: "W1",
        schedule_slots: [{ dayOfWeek: 1, startTime: "10:00", endTime: "11:00" }],
        starts_on: "2027-01-04T00:00:00Z",
        ends_on: "2027-02-26",
        archived_at: "2026-12-01",
      },
      { group_id: "workshops", drop_in_enabled: true },
      ["w4"],
      20000,
    );
    expect(section).toMatchObject({
      id: "w1",
      startsOn: "2027-01-04",
      groupId: "workshops",
      includedSectionIds: ["w4"],
      ownMonthlyFee: 20000,
      dropInEnabled: true,
      archived: true,
    });
    expect(mapBundleSection({ id: "x", name: "X", starts_on: "2027-01-01", ends_on: "2027-02-01" }, undefined, [], 0).groupId).toBeNull();

    const quote = mapBundleQuote({
      registration_id: "reg",
      cohort_id: "cohort",
      kind: "drop_in",
      status: "priced",
      section_ids: ["w1"],
      year: 2027,
      month: 1,
      currency: "CLP",
      monthly_total: 9000,
      amount_due: 9000,
      lines: [{ sectionId: "w1", sectionName: "W1", amount: 9000, state: "priced" }],
      reasons: ["tier_missing"],
      notes: "n",
      discount_requested: true,
      agreed_total: 8000,
      agreed_by: "admin",
      student_id: "stu",
      captured_at: "t",
      class_date: "2027-01-11",
    });
    expect(quote).toMatchObject({ kind: "drop_in", agreedTotal: 8000, studentId: "stu", classDate: "2027-01-11" });
    expect(mapBundleQuote({ registration_id: "r", cohort_id: "c", status: "needs_review" }).status).toBe("needs_review");

    const charge = mapBundleCharge({
      student_id: "s",
      section_id: "w1",
      year: 2027,
      month: 1,
      amount: 10,
      state: "included",
      currency: "CLP",
    });
    expect(bundleChargeToRow(charge)).toEqual({
      section_id: "w1",
      year: 2027,
      month: 1,
      amount: 10,
      state: "included",
      currency: "CLP",
    });
  });

  it("writes a quote row and clears agreed_by when there is no agreement", () => {
    const quote = draft();
    expect(bundleQuoteToRow(quote, "staff").agreed_by).toBeNull();
    expect(bundleQuoteToRow({ ...quote, agreedTotal: 1000 }, "staff").agreed_by).toBe("staff");
  });
});
