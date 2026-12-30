/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const loadSectionBillingModes = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/loadSectionBillingModes", () => ({
  loadSectionBillingModes: (...args: unknown[]) => loadSectionBillingModes(...args),
}));

import { loadDirectoryStudentBillingFlags } from "@/lib/dashboard/loadDirectoryStudentBillingFlags";

// REGRESSION CHECK: directory monthly flags apply when a bundle charge exists.

function thenable(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    then: (resolve: (value: unknown) => void) => resolve({ data, error: null }),
  };
}

describe("loadDirectoryStudentBillingFlags bundle amount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("treats a priced bundle month as monthly billing that applies", async () => {
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([
          {
            id: "enr-1",
            student_id: "stu",
            section_id: "sec-1",
            created_at: "2026-01-01T00:00:00.000Z",
            enrollment_fee_exempt: true,
            enrollment_fee_receipt_status: null,
            last_enrollment_paid_at: null,
            academic_sections: {
              id: "sec-1",
              name: "A",
              starts_on: "2026-01-01",
              ends_on: "2026-12-31",
              schedule_slots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
              enrollment_fee_amount: 0,
              monthly_fee_charge_mode: "full_month_fee",
              allow_advance_monthly_payment: false,
              academic_cohorts: { name: "C", default_enrollment_fee_amount: null, default_monthly_fee: 90000 },
            },
          },
        ]);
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
    const flags = await loadDirectoryStudentBillingFlags({ from } as never, ["stu"], new Date(2026, 7, 15));
    expect(flags.get("stu")?.monthlyStatus).not.toBe("na");
  });
});
