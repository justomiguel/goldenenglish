import { describe, expect, it } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { bundleSectionReferenceFee } from "@/lib/billing/bundleSectionReferenceFee";

// REGRESSION CHECK: a bundle section reference uses the plan currency and the common charge.

describe("bundleSectionReferenceFee", () => {
  it("returns null outside the bundle cohort", () => {
    expect(
      bundleSectionReferenceFee({
        charges: indexBundleCharges(["other"], "CLP", []),
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        studentIds: ["stu"],
      }),
    ).toBeNull();
  });

  it("uses the most common priced charge in the shown year and the plan currency", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      { studentId: "a", sectionId: "sec-1", year: 2027, month: 1, amount: 30000, state: "priced", currency: "CLP" },
      { studentId: "b", sectionId: "sec-1", year: 2027, month: 1, amount: 30000, state: "priced", currency: "CLP" },
      { studentId: "c", sectionId: "sec-1", year: 2027, month: 1, amount: 45000, state: "priced", currency: "CLP" },
    ]);
    expect(
      bundleSectionReferenceFee({
        charges,
        sectionId: "sec-1",
        year: 2027,
        month: 0,
        studentIds: ["a", "b", "c"],
      }),
    ).toEqual({ amount: 30000, currency: "CLP" });
  });

  it("breaks a tie with the highest priced charge", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      { studentId: "a", sectionId: "sec-1", year: 2027, month: 1, amount: 30000, state: "priced", currency: "CLP" },
      { studentId: "b", sectionId: "sec-1", year: 2027, month: 1, amount: 45000, state: "priced", currency: "CLP" },
    ]);
    expect(
      bundleSectionReferenceFee({
        charges,
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        studentIds: ["a", "b"],
      }),
    ).toEqual({ amount: 45000, currency: "CLP" });
  });

  it("falls back to the reference charge when the shown year has no priced amount", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      { studentId: "a", sectionId: "sec-1", year: 2027, month: 1, amount: 0, state: "included", currency: "CLP" },
    ]);
    expect(
      bundleSectionReferenceFee({
        charges,
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        studentIds: ["a"],
      }),
    ).toEqual({ amount: 0, currency: "CLP" });
  });

  it("keeps the plan currency when a covered section has no charges yet", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", []);
    expect(
      bundleSectionReferenceFee({
        charges,
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        studentIds: ["a"],
      }),
    ).toEqual({ amount: null, currency: "CLP" });
  });

  it("returns a null amount when every charge in the shown year needs review", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      { studentId: "a", sectionId: "sec-1", year: 2027, month: 1, amount: 0, state: "needs_review", currency: "CLP" },
    ]);
    expect(
      bundleSectionReferenceFee({
        charges,
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        studentIds: ["a"],
      }),
    ).toEqual({ amount: null, currency: "CLP" });
  });
});
