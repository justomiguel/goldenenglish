/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const loadStudentYearSectionPaymentsMap = vi.fn();
const loadSectionBillingModes = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/loadStudentYearSectionPaymentsMap", () => ({
  loadStudentYearSectionPaymentsMap: (...args: unknown[]) => loadStudentYearSectionPaymentsMap(...args),
}));
vi.mock("@/lib/billing/loadSectionBillingModes", () => ({
  loadSectionBillingModes: (...args: unknown[]) => loadSectionBillingModes(...args),
}));

import { loadStudentMonthlyPaymentsView } from "@/lib/billing/loadStudentMonthlyPaymentsView";

// REGRESSION CHECK: the student payments view must use the tagged bundle amount.

function thenable(data: unknown) {
  const chain: Record<string, unknown> = {};
  const ret = () => chain;
  for (const method of ["select", "eq", "in", "is", "order"]) chain[method] = ret;
  chain.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve({ data, error: null }).then(resolve);
  return chain;
}

describe("loadStudentMonthlyPaymentsView bundle amount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadStudentYearSectionPaymentsMap.mockResolvedValue(new Map());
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

  it("uses the bundle charge instead of the section fee plan", async () => {
    const from = vi.fn((table: string) => {
      if (table === "section_enrollments") {
        return thenable([
          {
            id: "enr-1",
            section_id: "sec-1",
            created_at: "2026-01-01",
            enrollment_fee_exempt: true,
            academic_sections: {
              id: "sec-1",
              name: "A",
              starts_on: "2026-01-01",
              ends_on: "2026-12-31",
              schedule_slots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
              enrollment_fee_amount: 0,
              monthly_fee_charge_mode: "full_month_fee",
              academic_cohorts: { name: "C", default_monthly_fee: 90000 },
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
    const view = await loadStudentMonthlyPaymentsView({ from } as never, "stu", null, {
      todayYear: 2026,
      todayMonth: 8,
    });
    expect(loadBundleCharges).toHaveBeenCalledWith({ studentIds: ["stu"], sectionIds: ["sec-1"] });
    expect(view.rows[0]?.cells[7]?.expectedAmount).toBe(30000);
    expect(view.rows[0]?.cells[7]?.bundleState).toBe("priced");
    expect(view.rows[0]?.cells[6]?.status).toBe("no-plan");
  });
});
