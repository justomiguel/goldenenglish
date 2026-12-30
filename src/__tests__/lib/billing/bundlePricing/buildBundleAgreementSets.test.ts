import { describe, expect, it } from "vitest";
import { buildBundleAgreementSets } from "@/lib/billing/bundlePricing/buildBundleAgreementSets";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: an agreement must use the same set of classes that the month charges use.

const plan = bundlePlanFixture();
const from = { year: 2026, month: 12 };

describe("buildBundleAgreementSets", () => {
  it("joins months with the same classes and shows stored charges", () => {
    const sets = buildBundleAgreementSets({
      plan,
      enrollments: [{ sectionId: "w1", enrolledOn: "2026-12-01" }, { sectionId: "w2", enrolledOn: "2026-12-01" }],
      agreements: [{ sectionKey: "w1,w2", total: 40000 }],
      charges: [{ studentId: "s", sectionId: "w1", year: 2027, month: 1, amount: 30000, state: "priced", currency: "CLP" }],
      from,
    });
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ sectionKey: "w1,w2", total: 40000, agreedTotal: 40000, status: "priced" });
    expect(sets[0].months.map((m) => m.month)).toEqual([1, 2]);
    expect(sets[0].lines.map((l) => l.amount)).toEqual([30000, 20000]);
  });

  it("splits months with different classes and skips past months", () => {
    const input = {
      plan,
      enrollments: [{ sectionId: "w1", enrolledOn: "2027-01-05" }, { sectionId: "w2", enrolledOn: "2027-02-01" }],
      agreements: [],
      charges: [],
    };
    expect(buildBundleAgreementSets({ ...input, from }).map((s) => [s.sectionKey, s.agreedTotal])).toEqual([
      ["w1", null],
      ["w1,w2", null],
    ]);
    expect(buildBundleAgreementSets({ ...input, from: { year: 2027, month: 3 } })).toEqual([]);
  });

  it("skips fully paid months while an open month remains", () => {
    const paid = (month: number) => ({ sectionId: "w1", year: 2027, month, amount: 25000 });
    const input = {
      plan,
      enrollments: [{ sectionId: "w1", enrolledOn: "2026-12-01" }],
      agreements: [],
      charges: [{ ...paid(1), studentId: "s", state: "priced" as const, currency: "CLP" }],
      from,
    };
    const [open] = buildBundleAgreementSets({ ...input, fixed: [paid(1)] });
    expect(open.months.map((m) => m.month)).toEqual([2]);
    expect(open.lines[0].amount).toBe(open.total);
    const [closed] = buildBundleAgreementSets({ ...input, fixed: [paid(1), paid(2)] });
    expect(closed.months.map((m) => m.month)).toEqual([1, 2]);
  });
});
