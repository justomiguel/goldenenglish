/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { loadAdminCohortCollectionsBulk } from "@/lib/billing/loadAdminCohortCollectionsBulk";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { CohortCollectionsBulkRaw } from "@/types/cohortCollectionsMatrix";

// REGRESSION CHECK: the cohort matrix uses the preloaded bundle charge.

describe("loadAdminCohortCollectionsBulk bundle amount", () => {
  it("uses the tagged charge in the student cell", async () => {
    const raw: CohortCollectionsBulkRaw = {
      cohort: { id: "cohort-1", name: "2026" },
      year: 2026,
      sections: [
        {
          id: "sec-1",
          name: "A",
          archived_at: null,
          starts_on: "2026-01-01",
          ends_on: "2026-12-31",
          schedule_slots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
          enrollment_fee_amount: 0,
        },
      ],
      enrollments: [
        {
          id: "enr-1",
          section_id: "sec-1",
          student_id: "stu-1",
          created_at: "2026-01-01",
          enrollment_fee_exempt: true,
        },
      ],
      profiles: [
        {
          id: "stu-1",
          first_name: "Ana",
          last_name: "Perez",
          dni_or_passport: "D1",
          enrollment_fee_exempt: true,
          enrollment_exempt_reason: null,
        },
      ],
      payments: [],
      scholarships: [],
      promotions: [],
      plans: [
        {
          id: "plan-1",
          section_id: "sec-1",
          effective_from_year: 2026,
          effective_from_month: 1,
          monthly_fee: 90000,
          currency: "CLP",
          archived_at: null,
        },
      ],
    };
    const supabase = {
      rpc: vi.fn().mockResolvedValue({ data: raw, error: null }),
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { default_enrollment_fee_amount: null, default_monthly_fee: null },
          error: null,
        }),
        then: (resolve: (v: unknown) => void) => resolve({ data: [], error: null }),
      })),
    } as never;
    const res = await loadAdminCohortCollectionsBulk(supabase, "cohort-1", {
      todayYear: 2026,
      todayMonth: 8,
      bundleCharges: indexBundleCharges(["sec-1"], "CLP", [
        {
          studentId: "stu-1",
          sectionId: "sec-1",
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    });
    expect(res?.sections[0]?.view.students[0]?.row.cells[7]?.expectedAmount).toBe(30000);
  });
});
