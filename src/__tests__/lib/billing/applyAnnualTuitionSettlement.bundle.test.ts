/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";

const collectBillableMonthsForSettlementYear = vi.fn();

vi.mock("@/lib/billing/collectBillableMonthsForSettlementYear", () => ({
  collectBillableMonthsForSettlementYear: (...args: unknown[]) =>
    collectBillableMonthsForSettlementYear(...args),
}));

import { applyAnnualTuitionSettlement } from "@/lib/billing/applyAnnualTuitionSettlement";

// REGRESSION CHECK: apply annual settlement is blocked for a covered section.

function supabase() {
  return {
    from: vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: "enr-1",
                    student_id: "stu",
                    section_id: "sec-1",
                    enrollment_fee_exempt: true,
                    academic_sections: { enrollment_fee_amount: 0 },
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      };
    }),
  } as never;
}

describe("applyAnnualTuitionSettlement bundle block", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns bundle_annual_blocked when the section is covered", async () => {
    collectBillableMonthsForSettlementYear.mockResolvedValue({
      months: [],
      currency: "CLP",
      bundleCovered: true,
    });
    await expect(
      applyAnnualTuitionSettlement(supabase(), {
        actorId: "admin",
        enrollmentId: "enr-1",
        coverageYear: 2026,
        acceptedTotal: 100,
        includesEnrollmentFee: false,
        adminNote: null,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_annual_blocked" });
  });
});
