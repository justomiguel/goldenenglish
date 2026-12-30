import type { SupabaseClient } from "@supabase/supabase-js";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import { bundleDisplayYear } from "@/lib/billing/bundlePlanPeriod";
import { loadStudentYearSectionPaymentsMap } from "@/lib/billing/loadStudentYearSectionPaymentsMap";
import type { StudentMonthlyPaymentRecord } from "@/lib/billing/studentMonthlyPaymentsRowModel";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

type PaymentsMap = Map<string | null, StudentMonthlyPaymentRecord[]>;

/**
 * Plans, payments, and year for each row of the student payments view.
 * Sections outside the bundle cohort keep their plans, payments, and year.
 */
export async function loadStudentBundleBilling(
  supabase: SupabaseClient,
  input: { studentId: string; sectionIds: string[]; todayYear: number; payments: PaymentsMap },
) {
  const { studentId, sectionIds, todayYear, payments } = input;
  const index = await loadBundleCharges({ studentIds: [studentId], sectionIds });
  const yearOf = (sectionId: string) =>
    index.covers(sectionId) ? bundleDisplayYear(index.plansFor(studentId, sectionId, []), todayYear) : todayYear;

  const later = new Map<number, string[]>();
  for (const id of sectionIds) {
    const year = yearOf(id);
    if (year !== todayYear) later.set(year, [...(later.get(year) ?? []), id]);
  }
  const laterPayments: PaymentsMap = new Map();
  const maps = await Promise.all(
    [...later].map(([year, ids]) => loadStudentYearSectionPaymentsMap(supabase, studentId, ids, year)),
  );
  for (const map of maps) for (const [id, rows] of map) laterPayments.set(id, rows);

  return (sectionId: string, fallback: SectionFeePlan[]) => {
    const plans = index.plansFor(studentId, sectionId, fallback);
    const year = yearOf(sectionId);
    if (year === todayYear) return { plans, payments: payments.get(sectionId) ?? [] };
    return { plans, payments: laterPayments.get(sectionId) ?? [], viewYear: year };
  };
}
