import { describe, expect, it } from "vitest";
import {
  buildBundleQuote,
  bundleQuoteChanged,
  findBundleOverlap,
  type BundleQuoteInput,
} from "@/lib/billing/bundlePricing/buildBundleQuote";
import { bundleSectionKey } from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a quote must never store a total that differs from the sum of its lines.
const base: BundleQuoteInput = {
  plan: bundlePlanFixture(),
  sectionIds: ["w1", "w2"],
  today: "2026-12-30",
};

function ok(over: Partial<BundleQuoteInput> = {}) {
  const result = buildBundleQuote({ ...base, ...over });
  if (!result.ok) throw new Error(result.code);
  return result.quote;
}
function code(over: Partial<BundleQuoteInput>) {
  const result = buildBundleQuote({ ...base, ...over });
  return result.ok ? "ok" : result.code;
}

describe("buildBundleQuote", () => {
  it("quotes the first month before the cohort starts", () => {
    expect(ok()).toMatchObject({
      kind: "bundle",
      status: "priced",
      year: 2027,
      month: 1,
      monthlyTotal: 48000,
      amountDue: 48000,
      sectionIds: ["w1", "w2"],
      notes: null,
    });
  });

  it("rejects invalid selections", () => {
    expect(code({ plan: bundlePlanFixture({ isActive: false }) })).toBe("bundle_not_available");
    expect(code({ sectionIds: [] })).toBe("bundle_no_sections");
    expect(code({ sectionIds: ["w1", "elsewhere"] })).toBe("bundle_cohort_mix");
    const archived = bundlePlanFixture({ sections: [bundleSection("w1", { archived: true })] });
    expect(code({ plan: archived, sectionIds: ["w1"] })).toBe("bundle_section_unavailable");
    expect(code({ today: "2027-03-01" })).toBe("bundle_no_month_left");
    const clash = bundlePlanFixture({ sections: [bundleSection("w1"), bundleSection("w2")] });
    expect(code({ plan: clash })).toBe("bundle_schedule_overlap");
  });

  it("ignores overlap between a section and its included section", () => {
    const plan = bundlePlanFixture({
      sections: [
        bundleSection("t1", { groupId: "tech", includedSectionIds: ["w4"] }),
        bundleSection("w4"),
      ],
    });
    expect(findBundleOverlap(plan, ["t1", "w4"])).toBeNull();
    expect(ok({ plan, sectionIds: ["t1"] }).sectionIds).toEqual(["t1", "w4"]);
  });

  it("requires notes for a discount request", () => {
    expect(code({ discountRequested: true, notes: "  " })).toBe("bundle_notes_required");
    expect(code({ notes: "x".repeat(501) })).toBe("bundle_notes_too_long");
    expect(ok({ discountRequested: true, notes: " hermanos " })).toMatchObject({
      status: "needs_review",
      amountDue: 0,
      notes: "hermanos",
      reasons: ["discount_requested"],
    });
  });

  it("charges only the difference for an existing student", () => {
    const quote = ok({
      sectionIds: ["w2"],
      existing: { sectionIds: ["w1"], agreements: [], paid: [{ year: 2027, month: 1, amount: 30000 }] },
    });
    expect(quote.monthlyTotal).toBe(48000);
    expect(quote.amountDue).toBe(18000);
    expect(quote.lines).toEqual([
      { sectionId: "w2", sectionName: "W2", amount: 18000, state: "priced" },
    ]);
  });

  it("never charges a negative difference and ignores other months", () => {
    const existing = { sectionIds: ["w1"], agreements: [] };
    expect(
      ok({ existing: { ...existing, paid: [{ year: 2027, month: 1, amount: 90000 }] } }).amountDue,
    ).toBe(0);
    expect(
      ok({ existing: { ...existing, paid: [{ year: 2027, month: 2, amount: 90000 }] } }).amountDue,
    ).toBe(48000);
  });

  it("applies an agreed amount for the same set only", () => {
    const agreement = { sectionKey: bundleSectionKey(["w1", "w2"]), total: 40000 };
    expect(ok({ agreement })).toMatchObject({ amountDue: 40000, agreedTotal: 40000 });
    expect(ok({ agreement, sectionIds: ["w1"] })).toMatchObject({
      amountDue: 30000,
      agreedTotal: null,
    });
  });

  it("detects a changed quote", () => {
    const quote = ok();
    expect(bundleQuoteChanged(quote, ok())).toBe(false);
    expect(bundleQuoteChanged(quote, ok({ sectionIds: ["w1"] }))).toBe(true);
    expect(bundleQuoteChanged(quote, { ...quote, month: 2 })).toBe(true);
  });
});
