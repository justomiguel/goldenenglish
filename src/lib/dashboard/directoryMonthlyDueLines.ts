import { referenceSectionFeePlan } from "@/lib/billing/referenceSectionFeePlan";
import { sectionIsClassPackBilled } from "@/lib/billing/sectionBillingMode";
import { taggedSectionMonthlyFee } from "@/lib/billing/taggedSectionMonthlyFee";
import type { BundleChargeIndex } from "@/lib/billing/bundlePricing/bundleChargePlans";
import type { MonthlyDueLine } from "@/lib/billing/sumDiscountedMonthlyDue";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

export function directoryMonthlyDueLines(input: {
  studentId: string;
  sections: Array<{ id: string; discountPercent: number | null }>;
  plansBySection: Map<string, SectionFeePlan[]>;
  billingModes: Map<string, string | null>;
  charges: BundleChargeIndex;
  year: number;
  month: number;
}): MonthlyDueLine[] {
  return input.sections.map((section) => {
    const skip = sectionIsClassPackBilled(input.billingModes.get(section.id) ?? null);
    const plans = input.charges.plansFor(
      input.studentId,
      section.id,
      input.plansBySection.get(section.id) ?? [],
    );
    const plan = skip ? null : referenceSectionFeePlan(plans, input.year, input.month);
    const tagged = plan?.bundleState ? taggedSectionMonthlyFee(plan) : null;
    return {
      skip,
      listAmount: tagged ? tagged.amount : (plan?.monthlyFee ?? null),
      currency: tagged ? tagged.currency : (plan?.currency ?? null),
      discountPercent: section.discountPercent,
    };
  });
}
