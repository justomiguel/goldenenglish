/** @vitest-environment node */
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveSectionPlanMonthlyAmount } from "@/lib/billing/resolveSectionPlanMonthlyAmount";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

// REGRESSION CHECK: the amount resolver uses the preloaded bundle charge.

const SECTION_ID = "sec-1";
const STUDENT_ID = "stu";

function createBillingSupabaseMock(): SupabaseClient {
  const from = vi.fn((table: string) => {
    if (table === "section_fee_plans") {
      return {
        select: () => ({
          is: () => ({
            eq: () =>
              Promise.resolve({
                data: [
                  {
                    id: "p1",
                    section_id: SECTION_ID,
                    effective_from_year: 2026,
                    effective_from_month: 1,
                    monthly_fee: 90000,
                    currency: "CLP",
                    archived_at: null,
                  },
                ],
                error: null,
              }),
          }),
        }),
      };
    }
    if (table === "section_enrollments") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "enr1", created_at: "2026-01-01" }, error: null }),
              }),
            }),
          }),
        }),
      };
    }
    if (table === "academic_sections") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { starts_on: "2026-01-01", ends_on: "2026-12-31", schedule_slots: [] },
              error: null,
            }),
          }),
        }),
      };
    }
    return {
      select: () => ({
        eq: () => Promise.resolve({ data: [], error: null }),
      }),
    };
  });
  return { from } as unknown as SupabaseClient;
}

describe("resolveSectionPlanMonthlyAmount bundle amount", () => {
  it("returns the tagged full-month amount", async () => {
    const result = await resolveSectionPlanMonthlyAmount(createBillingSupabaseMock(), STUDENT_ID, SECTION_ID, 2026, 8, {
      billingScope: "plan-year",
      ignoreScholarships: true,
      bundleCharges: indexBundleCharges([SECTION_ID], "CLP", [
        {
          studentId: STUDENT_ID,
          sectionId: SECTION_ID,
          year: 2026,
          month: 8,
          amount: 30000,
          state: "priced",
          currency: "CLP",
        },
      ]),
    });
    expect(result).toMatchObject({ code: "ok", amount: 30000, currency: "CLP" });
  });

  it("rejects included and needs_review with their codes", async () => {
    const included = await resolveSectionPlanMonthlyAmount(
      createBillingSupabaseMock(),
      STUDENT_ID,
      SECTION_ID,
      2026,
      8,
      {
        bundleCharges: indexBundleCharges([SECTION_ID], "CLP", [
          {
            studentId: STUDENT_ID,
            sectionId: SECTION_ID,
            year: 2026,
            month: 8,
            amount: 0,
            state: "included",
            currency: "CLP",
          },
        ]),
      },
    );
    expect(included).toEqual({ code: "bundle_included" });
    const review = await resolveSectionPlanMonthlyAmount(
      createBillingSupabaseMock(),
      STUDENT_ID,
      SECTION_ID,
      2026,
      8,
      {
        bundleCharges: indexBundleCharges([SECTION_ID], "CLP", [
          {
            studentId: STUDENT_ID,
            sectionId: SECTION_ID,
            year: 2026,
            month: 8,
            amount: 0,
            state: "needs_review",
            currency: "CLP",
          },
        ]),
      },
    );
    expect(review).toEqual({ code: "bundle_month_review_pending" });
  });
});
