import { describe, it, expect } from "vitest";
import {
  buildStudentMonthlyPaymentsRow,
  type StudentMonthlyPaymentRecord,
  type BuildStudentMonthlyPaymentsRowInput,
} from "@/lib/billing/buildStudentMonthlyPaymentsRow";
import type { SectionFeePlan } from "@/types/sectionFeePlan";
import type { SectionScheduleSlot } from "@/types/academics";

const plan: SectionFeePlan = {
  id: "plan1",
  sectionId: "sec1",
  effectiveFromYear: 2026,
  effectiveFromMonth: 1,
  monthlyFee: 100,
  currency: "USD",
  archivedAt: null,
};

// Section operates from March through December 2026, both Tuesdays and Thursdays.
const tuesdayThursday: SectionScheduleSlot[] = [
  { dayOfWeek: 2, startTime: "18:00", endTime: "19:30" },
  { dayOfWeek: 4, startTime: "18:00", endTime: "19:30" },
];

function recordFor(
  month: number,
  status: StudentMonthlyPaymentRecord["status"],
  withReceipt = true,
): StudentMonthlyPaymentRecord {
  return {
    id: `pay-${month}`,
    sectionId: "sec1",
    month,
    year: 2026,
    amount: 100,
    status,
    receiptSignedUrl: withReceipt ? `https://example.com/receipt-${month}.pdf` : null,
  };
}

function baseInput(
  overrides: Partial<BuildStudentMonthlyPaymentsRowInput> = {},
): BuildStudentMonthlyPaymentsRowInput {
  return {
    sectionId: "sec1",
    sectionName: "S1",
    cohortName: "C1",
    plans: [plan],
    payments: [],
    scholarship: null,
    todayYear: 2026,
    todayMonth: 5,
    sectionStartsOn: "2026-03-01",
    sectionEndsOn: "2026-12-31",
    studentEnrolledAt: "2026-03-01",
    scheduleSlots: tuesdayThursday,
    sectionEnrollmentFeeAmount: 150,
    ...overrides,
  };
}

describe("buildStudentMonthlyPaymentsRow", () => {
  it("marks months outside section operative range as out-of-period", () => {
    const row = buildStudentMonthlyPaymentsRow(baseInput());
    expect(row.cells[0].status).toBe("out-of-period");
    expect(row.cells[1].status).toBe("out-of-period");
    expect(row.cells[2].status).toBe("due");
    expect(row.cells[11].status).toBe("due");
    expect(row.hasActivePlan).toBe(true);
    expect(row.enrollmentFeeAmount).toBe(150);
    expect(row.enrollmentFeeExempt).toBe(false);
    expect(row.enrollmentFeeCurrency).toBe("USD");
    expect(row.lastEnrollmentPaidAt).toBeNull();
  });

  it("exposes lastEnrollmentPaidAt on the row", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ lastEnrollmentPaidAt: "2026-04-01T00:00:00.000Z" }),
    );
    expect(row.lastEnrollmentPaidAt).toBe("2026-04-01T00:00:00.000Z");
  });

  it("keeps the enrollment fee exemption reason for the portal strip", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        sectionEnrollmentFeeAmount: 0,
        sectionEnrollmentFeeExempt: true,
        sectionEnrollmentFeeExemptReason: "Sibling scholarship",
      }),
    );
    expect(row.enrollmentFeeAmount).toBe(0);
    expect(row.enrollmentFeeExempt).toBe(true);
    expect(row.enrollmentFeeExemptReason).toBe("Sibling scholarship");
  });

  it("returns no-plan for every month when there are no plans", () => {
    const row = buildStudentMonthlyPaymentsRow(baseInput({ plans: [] }));
    expect(row.cells.every((c) => c.status === "no-plan")).toBe(true);
    expect(row.hasActivePlan).toBe(false);
    // Enrollment amount survives even without a plan, but currency is unknown
    // until a plan exists, so the strip should not display an amount.
    expect(row.enrollmentFeeCurrency).toBeNull();
  });

  it("returns enrollmentFeeAmount=0 and currency=null when section does not charge matricula", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ sectionEnrollmentFeeAmount: 0 }),
    );
    expect(row.enrollmentFeeAmount).toBe(0);
    expect(row.enrollmentFeeCurrency).toBeNull();
  });

  it("derives status from existing payment rows", () => {
    const payments = [
      recordFor(3, "approved"),
      recordFor(4, "rejected"),
      recordFor(5, "exempt"),
      recordFor(6, "pending", true),
      recordFor(7, "pending", false),
    ];
    const row = buildStudentMonthlyPaymentsRow(baseInput({ payments }));
    expect(row.cells[2].status).toBe("approved");
    expect(row.cells[3].status).toBe("rejected");
    expect(row.cells[4].status).toBe("exempt");
    expect(row.cells[5].status).toBe("pending");
    expect(row.cells[6].status).toBe("due");
  });

  it("flags the current month with isCurrent", () => {
    const row = buildStudentMonthlyPaymentsRow(baseInput());
    expect(row.cells[4].isCurrent).toBe(true);
    expect(row.cells.filter((c) => c.isCurrent)).toHaveLength(1);
  });

  it("applies scholarship discount to expected amount on full-month cells", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        scholarship: {
          discount_percent: 50,
          valid_from_year: 2026,
          valid_from_month: 1,
          valid_until_year: null,
          valid_until_month: null,
          is_active: true,
        },
      }),
    );
    expect(row.cells[4].originalExpectedAmount).toBe(100);
    expect(row.cells[4].expectedAmount).toBe(50);
    expect(row.cells[4].scholarshipDiscountPercent).toBe(50);
    expect(row.cells[4].fullMonthOriginalExpectedAmount).toBe(100);
    expect(row.cells[4].fullMonthExpectedAmount).toBe(50);
  });

  it("marks a month fully covered by scholarship as exempt with no amount due", () => {
    // REGRESSION CHECK: Student/tutor payment strips must not invite receipt
    // uploads when scholarship coverage reduces the effective monthly amount to
    // zero. Partial scholarships still remain payable with the net amount.
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        scholarship: {
          discount_percent: 100,
          valid_from_year: 2026,
          valid_from_month: 5,
          valid_until_year: 2026,
          valid_until_month: 5,
          is_active: true,
        },
      }),
    );

    const may = row.cells[4];
    expect(may.status).toBe("exempt");
    expect(may.originalExpectedAmount).toBe(100);
    expect(may.expectedAmount).toBe(0);
    expect(may.scholarshipDiscountPercent).toBe(100);
    expect(may.fullMonthOriginalExpectedAmount).toBe(100);
    expect(may.fullMonthExpectedAmount).toBe(0);
  });

  it("keeps discounted reference amounts for scholarship months outside the operative window", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        scholarship: {
          discount_percent: 50,
          valid_from_year: 2026,
          valid_from_month: 1,
          valid_until_year: 2026,
          valid_until_month: 2,
          is_active: true,
        },
      }),
    );

    expect(row.cells[0].status).toBe("out-of-period");
    expect(row.cells[0].originalExpectedAmount).toBe(100);
    expect(row.cells[0].expectedAmount).toBe(50);
    expect(row.cells[0].scholarshipDiscountPercent).toBe(50);
  });

  it("exposes the plan currency on each cell when there is a plan", () => {
    const row = buildStudentMonthlyPaymentsRow(baseInput());
    expect(row.cells[4].currency).toBe("USD");
  });

  it("prorates expected amount when student enrolls mid-month", () => {
    // Section dictates Tuesdays/Thursdays during May 2026.
    // May 2026 Tuesdays: 5,12,19,26 — Thursdays: 7,14,21,28 → 8 classes total.
    // Student joins on 2026-05-20: only Tuesday 26 + Thursday 21,28 → 3 classes.
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ studentEnrolledAt: "2026-05-20" }),
    );
    const may = row.cells[4];
    expect(may.status).toBe("due");
    expect(may.proration).toEqual({ numerator: 3, denominator: 8 });
    expect(may.expectedAmount).toBe(37.5);
    expect(may.fullMonthExpectedAmount).toBe(100);
  });

  it("uses full monthly fee when monthlyFeeChargeMode is full_month_fee despite mid-month enrollment", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        studentEnrolledAt: "2026-05-20",
        monthlyFeeChargeMode: "full_month_fee",
      }),
    );
    const may = row.cells[4];
    expect(may.status).toBe("due");
    expect(may.proration).toEqual({ numerator: 1, denominator: 1 });
    expect(may.expectedAmount).toBe(100);
    expect(may.fullMonthExpectedAmount).toBe(100);
  });

  it("sets out-of-period when the student joined after the month ended", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ studentEnrolledAt: "2026-06-01", todayMonth: 6 }),
    );
    expect(row.cells[4].status).toBe("out-of-period");
    expect(row.cells[4].proration).toBeNull();
  });

  it("charges a full month when a plan is active but the schedule has no detectable classes", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        scheduleSlots: [],
        sectionStartsOn: "2026-05-01",
        sectionEndsOn: "2026-05-31",
        studentEnrolledAt: "2026-05-01",
      }),
    );
    const may = row.cells[4];
    expect(may.status).toBe("due");
    expect(may.expectedAmount).toBe(100);
    expect(may.proration).toEqual({ numerator: 1, denominator: 1 });
  });

  // REGRESSION CHECK: switching an existing section to class-pack billing leaves its old
  // `section_fee_plans` rows in place. Without this guard the grid keeps rendering `due` cells with
  // amounts for a section that is no longer charged monthly — phantom debt shown to admin and family.
  it("uses the cohort monthly default when the section has no plan", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ plans: [], cohortDefaultMonthlyFee: 80 }),
    );
    expect(row.hasActivePlan).toBe(true);
    expect(row.cells[4].status).toBe("due");
    expect(row.cells[4].expectedAmount).toBe(80);
    expect(row.cells[4].currency).toBe("USD");
  });

  it("ignores a cohort monthly default when the section is billed by class packs", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        plans: [],
        sectionBillingMode: "class_pack",
        cohortDefaultMonthlyFee: 80,
      }),
    );
    expect(row.hasActivePlan).toBe(false);
    expect(row.cells.every((cell) => cell.status === "no-plan")).toBe(true);
  });

  it("charges nothing when the section is billed by class packs, even with fee plans still on file", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({ sectionBillingMode: "class_pack" }),
    );

    expect(row.hasActivePlan).toBe(false);
    expect(row.cells.every((cell) => cell.status === "no-plan")).toBe(true);
    expect(row.cells.every((cell) => cell.expectedAmount === null)).toBe(true);
    expect(row.cells.every((cell) => cell.originalExpectedAmount === null)).toBe(true);
    // Spec D12: matrícula is a one-time per-section charge, orthogonal to how classes are priced.
    expect(row.enrollmentFeeAmount).toBe(150);
  });

  it("keeps billing monthly when the mode is absent or unrecognised, so no section silently stops being charged", () => {
    for (const mode of [undefined, null, "", "section_monthly_fee", "gibberish"]) {
      const row = buildStudentMonthlyPaymentsRow(
        baseInput({ sectionBillingMode: mode as never }),
      );
      expect(row.cells[4].status).toBe("due");
      expect(row.cells[4].expectedAmount).toBe(100);
    }
  });

  it("can bill the full fee-plan year for admin collection matrices", () => {
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        billingScope: "plan-year",
        sectionStartsOn: "2026-03-03",
        sectionEndsOn: "2026-09-30",
        studentEnrolledAt: "2026-04-25",
      }),
    );

    expect(row.cells.every((cell) => cell.status === "due")).toBe(true);
    expect(row.cells.reduce((sum, cell) => sum + (cell.expectedAmount ?? 0), 0)).toBe(1200);
  });

  it("uses the tagged bundle charge as a full-month amount and skips proration", () => {
    // REGRESSION CHECK: a bundle charge is already a full-month amount. Class
    // proration must not shrink it, and a scholarship still applies after.
    const tagged: SectionFeePlan = {
      id: "bundle:stu:sec1:2026-5",
      sectionId: "sec1",
      effectiveFromYear: 2026,
      effectiveFromMonth: 5,
      monthlyFee: 30000,
      currency: "CLP",
      archivedAt: null,
      bundleState: "priced",
    };
    const row = buildStudentMonthlyPaymentsRow(
      baseInput({
        plans: [tagged],
        todayMonth: 5,
        scholarship: {
          discount_percent: 50,
          valid_from_year: 2026,
          valid_from_month: 5,
          valid_until_year: 2026,
          valid_until_month: 5,
          is_active: true,
        },
      }),
    );
    expect(row.cells[4].status).toBe("due");
    expect(row.cells[4].bundleState).toBe("priced");
    expect(row.cells[4].originalExpectedAmount).toBe(30000);
    expect(row.cells[4].expectedAmount).toBe(15000);
    expect(row.cells[4].proration).toBeNull();
    expect(row.cells[3].status).toBe("no-plan");
  });

  it("shows an included bundle month as included, not as an exemption", () => {
    const tagged: SectionFeePlan = {
      id: "bundle:stu:sec1:2026-5",
      sectionId: "sec1",
      effectiveFromYear: 2026,
      effectiveFromMonth: 5,
      monthlyFee: 0,
      currency: "CLP",
      archivedAt: null,
      bundleState: "included",
    };
    const row = buildStudentMonthlyPaymentsRow(baseInput({ plans: [tagged], todayMonth: 5 }));
    expect(row.cells[4].status).toBe("included");
    expect(row.cells[4].bundleState).toBe("included");
    expect(row.cells[4].expectedAmount).toBe(0);
  });

  it("shows a needs_review bundle month as price pending and not payable", () => {
    const tagged: SectionFeePlan = {
      id: "bundle:stu:sec1:2026-5",
      sectionId: "sec1",
      effectiveFromYear: 2026,
      effectiveFromMonth: 5,
      monthlyFee: 0,
      currency: "CLP",
      archivedAt: null,
      bundleState: "needs_review",
    };
    const row = buildStudentMonthlyPaymentsRow(baseInput({ plans: [tagged], todayMonth: 5 }));
    expect(row.cells[4].status).toBe("needs-review");
    expect(row.cells[4].bundleState).toBe("needs_review");
    expect(row.cells[4].expectedAmount).toBeNull();
  });
});
