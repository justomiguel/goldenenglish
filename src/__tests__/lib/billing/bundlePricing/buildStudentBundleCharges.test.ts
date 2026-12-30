// REGRESSION CHECK: Changing month charges may affect stored amounts because paid lines must stay fixed.
import { describe, expect, it } from "vitest";
import {
  applyBundleAgreement,
  buildStudentBundleCharges,
  bundleSectionKey,
  priceBundleSet,
} from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

const plan = bundlePlanFixture();
const enrolled = (...ids: string[]) => ids.map((sectionId) => ({ sectionId, enrolledOn: "2026-12-30" }));

describe("buildStudentBundleCharges", () => {
  it("charges the full bundle in each month", () => {
    const charges = buildStudentBundleCharges({
      plan,
      studentId: "s",
      enrollments: enrolled("w1", "w2"),
      agreements: [],
    });
    expect(charges.map((c) => [c.month, c.sectionId, c.amount])).toEqual([
      [1, "w1", 24000],
      [1, "w2", 24000],
      [2, "w1", 24000],
      [2, "w2", 24000],
    ]);
  });

  it("starts at the enrollment month and skips months without the section", () => {
    const p = bundlePlanFixture({
      sections: [bundleSection("w1"), bundleSection("w2", { endsOn: "2027-01-29" })],
    });
    const charges = buildStudentBundleCharges({
      plan: p,
      studentId: "s",
      enrollments: enrolled("w1", "w2", "other"),
      agreements: [],
    });
    expect(charges.filter((c) => c.month === 2).map((c) => c.amount)).toEqual([30000]);
    const late = buildStudentBundleCharges({
      plan: p,
      studentId: "s",
      enrollments: [{ sectionId: "w1", enrolledOn: "2027-02-10" }],
      agreements: [],
    });
    expect(late.map((c) => c.month)).toEqual([2]);
  });

  it("marks review months and applies a matching agreement", () => {
    const ids = ["f1", "m1"];
    const base = { plan, studentId: "s", enrollments: enrolled(...ids) };
    expect(buildStudentBundleCharges({ ...base, agreements: [] })[0].state).toBe("needs_review");
    const agreed = buildStudentBundleCharges({
      ...base,
      agreements: [{ sectionKey: bundleSectionKey(ids), total: 90001 }],
    });
    expect(agreed.slice(0, 2).map((c) => [c.state, c.amount])).toEqual([
      ["priced", 45001],
      ["priced", 45000],
    ]);
  });

  it("keeps included sections at zero under an agreement", () => {
    const evaluation = priceBundleSet(plan, ["t1"], [
      { sectionKey: bundleSectionKey(["t1", "w4"]), total: 50000 },
    ]);
    expect(evaluation.agreed).toBe(true);
    expect(evaluation.lines.map((l) => l.amount)).toEqual([50000, 0]);
    expect(applyBundleAgreement(evaluation, 0).total).toBe(0);
  });

  it("splits an agreement in proportion to the list prices", () => {
    const evaluation = priceBundleSet(plan, ["f1", "w1"], [
      { sectionKey: bundleSectionKey(["f1", "w1"]), total: 40000 },
    ]);
    expect(evaluation.lines.map((l) => l.amount)).toEqual([32500, 7500]);
  });

  it("keeps paid lines and charges the difference on new lines", () => {
    const charges = buildStudentBundleCharges({
      plan,
      studentId: "s",
      enrollments: enrolled("w1", "w2"),
      agreements: [],
      fixed: [{ year: 2027, month: 1, sectionId: "w1", amount: 30000 }],
    });
    expect(charges.map((c) => c.amount)).toEqual([30000, 18000, 24000, 24000]);
  });

  it("never goes below zero and skips earlier months", () => {
    const charges = buildStudentBundleCharges({
      plan,
      studentId: "s",
      enrollments: enrolled("w1", "w2"),
      agreements: [],
      from: { year: 2027, month: 2 },
      fixed: [{ year: 2027, month: 2, sectionId: "w1", amount: 60000 }],
    });
    expect(charges.map((c) => [c.month, c.amount])).toEqual([
      [2, 60000],
      [2, 0],
    ]);
  });
});
