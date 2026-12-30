import { describe, expect, it } from "vitest";
import {
  directoryEnrollmentFeeAmount,
  monthlySignalForStudent,
} from "@/lib/dashboard/directoryMonthlySignal";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { DirectoryFlagEnrollmentRow } from "@/lib/dashboard/directoryMonthlySignal";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

// REGRESSION CHECK: directory monthly flags use the tagged bundle charge.

const enrollment: DirectoryFlagEnrollmentRow = {
  id: "enr-1",
  student_id: "stu",
  section_id: "sec-1",
  created_at: "2026-01-01",
  academic_sections: {
    id: "sec-1",
    name: "A",
    starts_on: "2026-01-01",
    ends_on: "2026-12-31",
    schedule_slots: [{ dayOfWeek: 2, startTime: "18:00", endTime: "19:30" }],
    enrollment_fee_amount: 80,
    monthly_fee_charge_mode: "full_month_fee",
    allow_advance_monthly_payment: false,
    academic_cohorts: { name: "C", default_enrollment_fee_amount: null, default_monthly_fee: 50000 },
  },
};

const fallback: SectionFeePlan = {
  id: "plan-1",
  sectionId: "sec-1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 90000,
  currency: "CLP",
  archivedAt: null,
};

describe("directoryEnrollmentFeeAmount", () => {
  it("reads the section enrollment fee", () => {
    expect(directoryEnrollmentFeeAmount(enrollment)).toBe(80);
  });

  it("reads nested section and cohort arrays", () => {
    expect(
      directoryEnrollmentFeeAmount({
        ...enrollment,
        academic_sections: [
          {
            ...(Array.isArray(enrollment.academic_sections)
              ? enrollment.academic_sections[0]
              : enrollment.academic_sections)!,
            enrollment_fee_amount: null,
            academic_cohorts: [{ name: "C", default_enrollment_fee_amount: 40, default_monthly_fee: 50000 }],
          },
        ],
      }),
    ).toBe(40);
  });
});

describe("monthlySignalForStudent", () => {
  it("applies monthly billing from a priced bundle charge", () => {
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2026,
        month: 8,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const signal = monthlySignalForStudent(
      "stu",
      [enrollment],
      new Map([["sec-1", [fallback]]]),
      [],
      new Map(),
      new Map([["sec-1", "section_monthly_fee"]]),
      2026,
      8,
      charges,
    );
    expect(signal.applies).toBe(true);
    expect(signal.overdue).toBe(false);
  });

  it("maps payment rows and nested section arrays", () => {
    const nested: DirectoryFlagEnrollmentRow = {
      ...enrollment,
      academic_sections: [
        {
          ...(Array.isArray(enrollment.academic_sections)
            ? enrollment.academic_sections[0]
            : enrollment.academic_sections)!,
          academic_cohorts: [{ name: "C", default_enrollment_fee_amount: null, default_monthly_fee: 50000 }],
        },
      ],
    };
    const charges = indexBundleCharges(["sec-1"], "CLP", [
      {
        studentId: "stu",
        sectionId: "sec-1",
        year: 2026,
        month: 8,
        amount: 30000,
        state: "priced",
        currency: "CLP",
      },
    ]);
    const signal = monthlySignalForStudent(
      "stu",
      [nested],
      new Map([["sec-1", [fallback]]]),
      [
        {
          id: "pay-1",
          student_id: "stu",
          section_id: "sec-1",
          month: 8,
          year: 2026,
          amount: null,
          status: "pending",
        },
      ],
      new Map(),
      new Map([["sec-1", "section_monthly_fee"]]),
      2026,
      8,
      charges,
    );
    expect(signal.applies).toBe(true);
  });

  it("returns no signal when the row builder throws", () => {
    const signal = monthlySignalForStudent(
      "stu",
      null as never,
      new Map(),
      [],
      new Map(),
      new Map(),
      2026,
      8,
      indexBundleCharges(["sec-1"], "CLP", []),
    );
    expect(signal).toEqual({ applies: false, overdue: false });
  });
});
