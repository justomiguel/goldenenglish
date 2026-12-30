/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));

import { loadTutorFamilyScholarshipSectionsForAdminDetail } from "@/lib/dashboard/loadAdminUserDetailTutorFamily";

// REGRESSION CHECK: tutor family scholarship sections show the tagged bundle amount.

function thenable(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    then: (resolve: (value: unknown) => void) => resolve({ data, error: null }),
  };
}

describe("loadTutorFamilyScholarshipSectionsForAdminDetail bundle amount", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-15T15:00:00Z"));
    loadBundleCharges.mockResolvedValue(
      indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu",
          sectionId: "sec-1",
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    );
  });
  afterEach(() => vi.useRealTimers());

  it("uses the bundle charge for a covered section", async () => {
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([{ section_id: "sec-1", academic_sections: { name: "A" } }]);
      }
      if (table === "section_fee_plans") {
        return thenable([
          {
            id: "plan-1",
            section_id: "sec-1",
            effective_from_year: 2026,
            effective_from_month: 1,
            monthly_fee: 90000,
            currency: "CLP",
            archived_at: null,
          },
        ]);
      }
      return thenable([]);
    });
    const options = await loadTutorFamilyScholarshipSectionsForAdminDetail({ from } as never, ["stu"]);
    expect(options[0]?.monthlyFeeAmount).toBe(30000);
    expect(options[0]?.monthlyFeeCurrency).toBe("CLP");
  });

  it("uses a sibling who has charges when the first student has none", async () => {
    loadBundleCharges.mockResolvedValue(
      indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu-b",
          sectionId: "sec-1",
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    );
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([{ section_id: "sec-1", academic_sections: { name: "A" } }]);
      }
      if (table === "section_fee_plans") {
        return thenable([
          {
            id: "plan-1",
            section_id: "sec-1",
            effective_from_year: 2026,
            effective_from_month: 1,
            monthly_fee: 90000,
            currency: "CLP",
            archived_at: null,
          },
        ]);
      }
      return thenable([]);
    });
    const options = await loadTutorFamilyScholarshipSectionsForAdminDetail({ from } as never, [
      "stu-a",
      "stu-b",
    ]);
    expect(options[0]?.monthlyFeeAmount).toBe(30000);
  });

  it("uses the first later charge when today is before the cohort starts", async () => {
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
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
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([{ section_id: "sec-1", academic_sections: { name: "A" } }]);
      }
      if (table === "section_fee_plans") {
        return thenable([
          {
            id: "plan-1",
            section_id: "sec-1",
            effective_from_year: 2026,
            effective_from_month: 1,
            monthly_fee: 90000,
            currency: "CLP",
            archived_at: null,
          },
        ]);
      }
      return thenable([]);
    });
    const options = await loadTutorFamilyScholarshipSectionsForAdminDetail({ from } as never, ["stu"]);
    expect(options[0]?.monthlyFeeAmount).toBe(30000);
  });
});
