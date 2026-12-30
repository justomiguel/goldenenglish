// REGRESSION CHECK: stored line sums that differ from the monthly total stay visible to staff.
import { describe, expect, it } from "vitest";
import {
  bundleAgreementLinesDiffer,
  toStudentBundleAgreementPanel,
} from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";
import type { BundleAgreementSet } from "@/lib/billing/bundlePricing/buildBundleAgreementSets";

const set: BundleAgreementSet = {
  sectionKey: "w1",
  months: [{ year: 2027, month: 1 }],
  currency: "CLP",
  status: "priced",
  total: 30000,
  reasons: [],
  agreedTotal: 25000,
  lines: [{ sectionId: "w1", sectionName: "W1", amount: 10000, state: "priced" }],
};

describe("studentBundleAgreementPanel", () => {
  it("maps sets and flags a stored sum that differs from the total", () => {
    const data = toStudentBundleAgreementPanel([set]);
    expect(data.currency).toBe("CLP");
    expect(data.sets[0]).toMatchObject({
      sectionKey: "w1",
      total: 30000,
      storedTotal: 10000,
      agreedTotal: 25000,
    });
    expect(bundleAgreementLinesDiffer(data.sets[0]!)).toBe(true);
    expect(bundleAgreementLinesDiffer({ ...data.sets[0]!, status: "needs_review" })).toBe(false);
  });

  it("returns an empty panel when there are no sets", () => {
    expect(toStudentBundleAgreementPanel([])).toEqual({ currency: "", sets: [] });
  });
});
