import { describe, expect, it } from "vitest";
import { collectionsActionReferenceFee } from "@/lib/billing/collectionsActionReferenceFee";
import type { SectionCollectionsView } from "@/types/sectionCollections";

// REGRESSION CHECK: a one-student collections action uses that student's bundle charge.

function view(): SectionCollectionsView {
  return {
    referenceMonthlyFeeAmount: 45000,
    referenceMonthlyFeeCurrency: "CLP",
    students: [
      {
        studentId: "a",
        row: {
          currentPlan: {
            id: "bundle:a:sec-1:2027-1",
            sectionId: "sec-1",
            effectiveFromYear: 2027,
            effectiveFromMonth: 1,
            monthlyFee: 30000,
            currency: "CLP",
            archivedAt: null,
            bundleState: "priced",
          },
          cells: [],
        },
      },
      {
        studentId: "b",
        row: {
          currentPlan: {
            id: "bundle:b:sec-1:2027-1",
            sectionId: "sec-1",
            effectiveFromYear: 2027,
            effectiveFromMonth: 1,
            monthlyFee: 45000,
            currency: "CLP",
            archivedAt: null,
            bundleState: "priced",
          },
          cells: [],
        },
      },
    ],
  } as unknown as SectionCollectionsView;
}

describe("collectionsActionReferenceFee", () => {
  it("uses the selected student's charge when one student is implied", () => {
    expect(collectionsActionReferenceFee(view(), ["a"])).toEqual({
      amount: 30000,
      currency: "CLP",
    });
  });

  it("keeps the section reference when several students are selected", () => {
    expect(collectionsActionReferenceFee(view(), ["a", "b"])).toEqual({
      amount: 45000,
      currency: "CLP",
    });
  });

  it("keeps the section reference when no student is implied", () => {
    expect(collectionsActionReferenceFee(view(), [])).toEqual({
      amount: 45000,
      currency: "CLP",
    });
  });

  it("uses zero when the selected student's charge is included", () => {
    const included = view();
    included.students[0]!.row.currentPlan = {
      ...included.students[0]!.row.currentPlan!,
      monthlyFee: 0,
      bundleState: "included",
    };
    expect(collectionsActionReferenceFee(included, ["a"])).toEqual({
      amount: 0,
      currency: "CLP",
    });
  });

  it("keeps the section reference when the selected plan is not a bundle plan", () => {
    const plain = view();
    plain.students[0]!.row.currentPlan = {
      ...plain.students[0]!.row.currentPlan!,
      bundleState: undefined,
    };
    expect(collectionsActionReferenceFee(plain, ["a"])).toEqual({
      amount: 45000,
      currency: "CLP",
    });
  });
});
