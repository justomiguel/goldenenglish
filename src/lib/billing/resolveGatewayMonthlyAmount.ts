import type { SupabaseClient } from "@supabase/supabase-js";
import { splitBundleAmount, sumBundleAmounts } from "@/lib/billing/bundlePricing/bundleMoney";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import {
  resolveSectionPlanMonthlyAmount,
  type SectionPlanAmountResult,
} from "@/lib/billing/resolveSectionPlanMonthlyAmount";
import { amountsMatchForCurrency } from "@/lib/billing/upsertApprovedMonthlyPaymentSupport";
import { logServerWarn } from "@/lib/logging/serverActionLog";

const upper = (currency: string) => currency.trim().toUpperCase();

function bundleCurrency(charges: BundleChargeIndex, studentId: string, sectionId: string): string | null {
  if (!charges.covers(sectionId)) return null;
  return charges.plansFor(studentId, sectionId, [])[0]?.currency ?? null;
}

/**
 * Amount for a payment that the gateway already confirmed.
 * A bundle price can change while the family pays. The confirmed amount then stands.
 */
export async function resolveGatewayMonthlyAmount(
  admin: SupabaseClient,
  studentId: string,
  sectionId: string,
  year: number,
  month: number,
  paid: { amount: number; currency: string; bundleCharges?: BundleChargeIndex },
): Promise<SectionPlanAmountResult> {
  const charges = paid.bundleCharges ?? (await loadBundleCharges({ studentIds: [studentId], sectionIds: [sectionId] }));
  const currency = bundleCurrency(charges, studentId, sectionId);
  if (!currency) return resolveSectionPlanMonthlyAmount(admin, studentId, sectionId, year, month);

  const plan = await resolveSectionPlanMonthlyAmount(admin, studentId, sectionId, year, month, {
    bundleCharges: charges,
  });
  if (plan.code === "class_pack_section" || upper(currency) !== upper(paid.currency) || !(paid.amount > 0)) {
    return plan;
  }
  if (plan.code === "ok" && amountsMatchForCurrency(plan.amount, paid.amount, upper(currency))) return plan;
  if (!paid.bundleCharges) {
    await logServerWarn("bundle.gatewayAmountChanged", {
      code: "bundle_quote_changed", studentId, sectionId, year, month,
      expected: plan.code === "ok" ? plan.amount : plan.code, paid: paid.amount,
    });
  }
  return { code: "ok", amount: paid.amount, currency, proration: { numerator: 1, denominator: 1, full: true } };
}

export type GatewayShare = { sectionId: string; amount: number; currency: string };

/**
 * Splits a confirmed total over the sections of one checkout.
 * Returns null when no section uses bundle prices or the amounts already match.
 */
export async function splitChangedBundleCheckout(input: {
  charges: BundleChargeIndex;
  studentId: string;
  lines: { sectionId: string; plan: SectionPlanAmountResult }[];
  amount: number;
  currency: string;
}): Promise<GatewayShare[] | null> {
  const { charges, studentId, lines, amount } = input;
  const cur = upper(input.currency);
  const covered = lines.map((l) => bundleCurrency(charges, studentId, l.sectionId));
  if (!covered.some(Boolean) || !(amount > 0)) return null;
  const now = lines.map((l) => (l.plan.code === "ok" ? l.plan.amount : 0));
  const valid = lines.every((l, i) => {
    const c = covered[i] ?? (l.plan.code === "ok" ? l.plan.currency : "");
    return upper(c) === cur && (covered[i] ? l.plan.code !== "class_pack_section" : now[i] > 0);
  });
  if (!valid) return null;
  if (now.every((a) => a > 0) && amountsMatchForCurrency(sumBundleAmounts(now, cur), amount, cur)) return null;

  const fixed = sumBundleAmounts(now.filter((_, i) => !covered[i]), cur);
  const rest = sumBundleAmounts([amount, -fixed], cur);
  if (rest <= 0) return null;
  const shares = splitBundleAmount(rest, now.filter((_, i) => covered[i]), cur);
  await logServerWarn("bundle.gatewayAmountChanged", {
    code: "bundle_quote_changed", studentId, expected: sumBundleAmounts(now, cur), paid: amount,
  });
  let next = 0;
  return lines
    .map((l, i) => ({ sectionId: l.sectionId, amount: covered[i] ? shares[next++] : now[i], currency: cur }))
    .filter((l) => l.amount > 0);
}
