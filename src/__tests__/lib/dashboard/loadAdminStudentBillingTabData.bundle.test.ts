/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";

const loadBundleCharges = vi.fn();
const loadSectionBillingModes = vi.fn();
const receiptSignedUrlForAdmin = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({
  loadBundleCharges: (...args: unknown[]) => loadBundleCharges(...args),
}));
vi.mock("@/lib/billing/loadSectionBillingModes", () => ({
  loadSectionBillingModes: (...args: unknown[]) => loadSectionBillingModes(...args),
}));
vi.mock("@/lib/payments/receiptSignedUrl", () => ({
  receiptSignedUrlForAdmin: (...args: unknown[]) => receiptSignedUrlForAdmin(...args),
}));

import { loadAdminStudentBillingTabData } from "@/lib/dashboard/loadAdminStudentBillingTabData";

// REGRESSION CHECK: the student billing tab shows the tagged bundle amount.

function thenable(data: unknown, singleData?: unknown) {
  const chain: Record<string, unknown> = {};
  const ret = () => chain;
  for (const method of ["select", "eq", "in", "is", "order"]) chain[method] = ret;
  chain.single = async () => ({ data: singleData ?? data, error: null });
  chain.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve({ data, error: null }).then(resolve);
  return chain;
}

describe("loadAdminStudentBillingTabData bundle amount", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-08-15T15:00:00Z"));
    loadSectionBillingModes.mockResolvedValue(new Map([["sec-1", "section_monthly_fee"]]));
    receiptSignedUrlForAdmin.mockResolvedValue(null);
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

  it("uses the bundle charge and marks the section covered", async () => {
    const from = vi.fn((table: string) => {
      if (table === "profiles") {
        return thenable(null, {
          role: "student",
          enrollment_fee_exempt: true,
          enrollment_exempt_reason: null,
          last_enrollment_paid_at: null,
        });
      }
      if (table === "section_enrollments") {
        return thenable([
          {
            id: "enr-1",
            status: "active",
            section_id: "sec-1",
            created_at: "2026-01-01",
            enrollment_fee_exempt: true,
            enrollment_exempt_reason: null,
            last_enrollment_paid_at: null,
            academic_sections: {
              name: "A",
              enrollment_fee_amount: 0,
              starts_on: "2026-01-01",
              ends_on: "2026-12-31",
              schedule_slots: [],
              academic_cohorts: { id: "c1", name: "C", default_monthly_fee: 90000 },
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
    const data = await loadAdminStudentBillingTabData({ from } as never, "stu");
    expect(data?.sectionBenefits[0]?.sectionMonthlyFeeAmount).toBe(30000);
    expect(data?.sectionBenefits[0]?.bundleCovered).toBe(true);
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
      if (table === "profiles") {
        return thenable(null, {
          role: "student",
          enrollment_fee_exempt: true,
          enrollment_exempt_reason: null,
          last_enrollment_paid_at: null,
        });
      }
      if (table === "section_enrollments") {
        return thenable([
          {
            id: "enr-1",
            status: "active",
            section_id: "sec-1",
            created_at: "2027-01-04",
            enrollment_fee_exempt: true,
            enrollment_exempt_reason: null,
            last_enrollment_paid_at: null,
            academic_sections: {
              name: "A",
              enrollment_fee_amount: 0,
              starts_on: "2027-01-04",
              ends_on: "2027-02-26",
              schedule_slots: [],
              academic_cohorts: { id: "c1", name: "C", default_monthly_fee: 90000 },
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
    const data = await loadAdminStudentBillingTabData({ from } as never, "stu");
    expect(data?.sectionBenefits[0]?.sectionMonthlyFeeAmount).toBe(30000);
    expect(data?.payments).toEqual([]);
  });
});
