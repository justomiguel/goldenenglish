/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import { loadAdminSectionCollectionsView } from "@/lib/billing/loadAdminSectionCollectionsView";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

// REGRESSION CHECK: the section collections loader uses the preloaded bundle charge.

interface TableResponse {
  data: unknown;
  error: null;
}

function buildSupabaseMock(responses: Record<string, TableResponse>) {
  return {
    from: vi.fn((table: string) => {
      const response = responses[table] ?? { data: [], error: null };
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        in: vi.fn(() => chain),
        is: vi.fn(() => chain),
        order: vi.fn(() => chain),
        limit: vi.fn(() => chain),
        range: vi.fn(() => Promise.resolve(response)),
        maybeSingle: vi.fn().mockResolvedValue(response),
        single: vi.fn().mockResolvedValue(response),
        then: (resolve: (v: TableResponse) => void) => resolve(response),
      };
      return chain;
    }),
  } as never;
}

const SECTION = {
  id: "sec-1",
  name: "Section A",
  archived_at: null,
  cohort_id: "cohort-1",
  starts_on: "2026-01-01",
  ends_on: "2026-12-31",
  schedule_slots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
  enrollment_fee_amount: 0,
  monthly_fee_charge_mode: "full_month_fee",
  academic_cohorts: { id: "cohort-1", name: "2026" },
};

describe("loadAdminSectionCollectionsView bundle amount", () => {
  it("uses the preloaded bundle charge for the student cell", async () => {
    const supa = buildSupabaseMock({
      academic_sections: { data: SECTION, error: null },
      section_enrollments: {
        data: [
          {
            id: "enr-1",
            student_id: "stu-1",
            created_at: "2026-01-01T00:00:00Z",
            enrollment_fee_exempt: true,
            enrollment_exempt_reason: null,
          },
        ],
        error: null,
      },
      section_fee_plans: {
        data: [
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
        error: null,
      },
      profiles: {
        data: [{ id: "stu-1", first_name: "Ana", last_name: "Perez", dni_or_passport: "D1" }],
        error: null,
      },
      payments: { data: [], error: null },
    });
    const view = await loadAdminSectionCollectionsView(supa, "sec-1", {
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
    expect(view?.students[0]?.row.cells[7]?.expectedAmount).toBe(30000);
    expect(view?.students[0]?.row.cells[7]?.bundleState).toBe("priced");
  });
});
