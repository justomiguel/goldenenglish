import { describe, expect, it } from "vitest";
import type { SectionCollectionsView } from "@/types/sectionCollections";
import {
  formatCohortCollectionsMoney,
  formatCohortCollectionsPercent,
  scholarshipDiscountForCohortMatrixPeriod,
  sectionBillingSummary,
  studentCellCurrency,
} from "@/lib/dashboard/cohortCollectionsMatrixSectionHelpers";

describe("cohortCollectionsMatrixSectionHelpers", () => {
  it("formats money and percent", () => {
    expect(formatCohortCollectionsMoney(1200, "es-ES", "EUR")).toMatch(/1/);
    expect(formatCohortCollectionsPercent(0.5, "en-US")).toMatch(/50/);
  });

  it("sectionBillingSummary falls back currency and fees", () => {
    const view = {
      students: [
        {
          row: {
            currentPlan: null,
            enrollmentFeeCurrency: "GBP",
            enrollmentFeeAmount: 50,
            cells: [],
          },
        },
      ],
    } as unknown as SectionCollectionsView;
    expect(sectionBillingSummary(view)).toEqual({
      monthlyFee: null,
      enrollmentFee: 50,
      currency: "GBP",
    });
  });

  it("sectionBillingSummary uses the bundle reference currency and amount", () => {
    const view = {
      referenceMonthlyFeeAmount: 30000,
      referenceMonthlyFeeCurrency: "CLP",
      students: [
        {
          row: {
            currentPlan: {
              monthlyFee: 90000,
              currency: "USD",
              bundleState: "priced",
            },
            enrollmentFeeCurrency: "USD",
            enrollmentFeeAmount: 0,
            cells: [{ bundleState: "priced", currency: "CLP" }],
          },
        },
      ],
    } as unknown as SectionCollectionsView;
    expect(sectionBillingSummary(view)).toEqual({
      monthlyFee: 30000,
      enrollmentFee: 0,
      currency: "CLP",
    });
  });

  it("studentCellCurrency scans cells", () => {
    expect(studentCellCurrency([{ currency: "MXN" } as never])).toBe("MXN");
    expect(studentCellCurrency([])).toBe("USD");
  });

  it("scholarshipDiscountForCohortMatrixPeriod returns null when zero", () => {
    const student = { scholarships: [] } as SectionCollectionsView["students"][number];
    expect(scholarshipDiscountForCohortMatrixPeriod(student, 2026, 1)).toBeNull();
  });
});
