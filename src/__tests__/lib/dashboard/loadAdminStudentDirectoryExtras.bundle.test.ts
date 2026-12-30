/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const loadDirectoryStudentBillingFlags = vi.fn();
const loadSectionBillingModes = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/dashboard/loadDirectoryStudentBillingFlags", () => ({
  loadDirectoryStudentBillingFlags: (...args: unknown[]) => loadDirectoryStudentBillingFlags(...args),
}));
vi.mock("@/lib/billing/loadSectionBillingModes", () => ({
  loadSectionBillingModes: (...args: unknown[]) => loadSectionBillingModes(...args),
}));

import { loadAdminStudentDirectoryExtras } from "@/lib/dashboard/loadAdminStudentDirectoryExtras";

// REGRESSION CHECK: directory monthly due uses the tagged bundle amount.

function thenable(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    then: (resolve: (value: unknown) => void) => resolve({ data, error: null }),
  };
}

describe("loadAdminStudentDirectoryExtras bundle amount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadDirectoryStudentBillingFlags.mockResolvedValue(new Map());
    loadSectionBillingModes.mockResolvedValue(new Map([["sec-1", "section_monthly_fee"]]));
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

  it("sums the bundle charge instead of the section fee plan", async () => {
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([
          { student_id: "stu", section_id: "sec-1", academic_sections: { name: "A", cohort_id: "c1" } },
        ]);
      }
      if (table === "section_fee_plans") {
        return thenable([
          {
            id: "p1",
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
    const extras = await loadAdminStudentDirectoryExtras({ from } as never, ["stu"], new Date(2026, 7, 15));
    expect(extras.monthlyDueByStudent.get("stu")).toEqual([{ amount: 30000, currency: "CLP" }]);
  });
});
