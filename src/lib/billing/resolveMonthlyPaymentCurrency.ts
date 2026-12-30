import type { SupabaseClient } from "@supabase/supabase-js";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import { resolveSectionPlanMonthlyAmount } from "@/lib/billing/resolveSectionPlanMonthlyAmount";

/** Currency for a payment notice. A bundle month keeps the plan currency in every state. */
export async function resolveMonthlyPaymentCurrency(
  supabase: SupabaseClient,
  studentId: string,
  sectionId: string,
  year: number,
  month: number,
): Promise<string> {
  const bundleCharges = await loadBundleCharges({ studentIds: [studentId], sectionIds: [sectionId] });
  if (bundleCharges.covers(sectionId)) return bundleCharges.plansFor(studentId, sectionId, [])[0]!.currency;
  const plan = await resolveSectionPlanMonthlyAmount(supabase, studentId, sectionId, year, month, { bundleCharges });
  return plan.code === "ok" ? plan.currency : "USD";
}
