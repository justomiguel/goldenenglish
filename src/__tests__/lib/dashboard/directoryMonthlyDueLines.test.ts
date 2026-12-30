import { describe, expect, it } from "vitest";
import { directoryMonthlyDueLines } from "@/lib/dashboard/directoryMonthlyDueLines";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: a covered section uses the tagged bundle amount, not the section fee plan.

const fallback: SectionFeePlan = {
  id: "plan-1",
  sectionId: "sec-1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 90000,
  currency: "CLP",
  archivedAt: null,
};

describe("directoryMonthlyDueLines", () => {
  it("uses the bundle charge for a covered section", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2026,
        month: 8,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const lines = directoryMonthlyDueLines({
      studentId: "stu",
      sections: [{ id: "sec-1", discountPercent: null }],
      plansBySection: new Map([["sec-1", [fallback]]]),
      billingModes: new Map([["sec-1", "section_monthly_fee"]]),
      charges,
      year: 2026,
      month: 8,
    });
    expect(lines[0]?.listAmount).toBe(30000);
  });

  it("uses the first later charge when today is before the cohort starts", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2027,
        month: 1,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const lines = directoryMonthlyDueLines({
      studentId: "stu",
      sections: [{ id: "sec-1", discountPercent: null }],
      plansBySection: new Map([["sec-1", [fallback]]]),
      billingModes: new Map([["sec-1", "section_monthly_fee"]]),
      charges,
      year: 2026,
      month: 12,
    });
    expect(lines[0]?.listAmount).toBe(30000);
    expect(lines[0]?.currency).toBe("CLP");
  });

  it("skips a class-pack section and keeps the fallback plan outside the cohort", () => {
    const charges = indexBundleCharges(["other"], "CLP", []);
    const lines = directoryMonthlyDueLines({
      studentId: "stu",
      sections: [
        { id: "sec-1", discountPercent: 10 },
        { id: "pack", discountPercent: null },
      ],
      plansBySection: new Map([["sec-1", [fallback]]]),
      billingModes: new Map([
        ["sec-1", "section_monthly_fee"],
        ["pack", "class_pack"],
      ]),
      charges,
      year: 2026,
      month: 8,
    });
    expect(lines[0]?.listAmount).toBe(90000);
    expect(lines[1]?.skip).toBe(true);
  });
});
