import { buildStudentMonthlyPaymentsRow } from "@/lib/billing/buildStudentMonthlyPaymentsRow";
import { bundleChargeToPlan } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { BundleChargeState } from "@/types/bundlePricing";

/** Payments row for 2027. Each charge is 100 CLP. `paid` lists approved months. */
export function bundleRowFixture(id: string, months: [number, BundleChargeState][], paid: number[] = []) {
  return buildStudentMonthlyPaymentsRow({
    sectionId: id,
    sectionName: id,
    cohortName: "C",
    plans: months.map(([month, state]) =>
      bundleChargeToPlan({ studentId: "s", sectionId: id, year: 2027, month, amount: 100, state, currency: "CLP" }),
    ),
    payments: paid.map((month) => ({
      id: `p${month}`, sectionId: id, month, year: 2027, amount: 100, status: "approved" as const, receiptSignedUrl: null,
    })),
    scholarship: [],
    todayYear: 2027,
    todayMonth: 1,
    sectionStartsOn: "2027-01-04",
    sectionEndsOn: "2027-02-26",
    studentEnrolledAt: null,
    scheduleSlots: [],
    sectionEnrollmentFeeAmount: 0,
  });
}
