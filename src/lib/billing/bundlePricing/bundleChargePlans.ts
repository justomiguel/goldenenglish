import type { BundleMonthCharge } from "@/types/bundlePricing";
import type { SectionFeePlan } from "@/types/sectionFeePlan";

/** Carries one month charge through the readers of `SectionFeePlan`. */
export function bundleChargeToPlan(c: BundleMonthCharge): SectionFeePlan {
  return {
    id: `bundle:${c.studentId}:${c.sectionId}:${c.year}-${c.month}`,
    sectionId: c.sectionId,
    effectiveFromYear: c.year,
    effectiveFromMonth: c.month,
    monthlyFee: c.amount,
    currency: c.currency,
    archivedAt: null,
    bundleState: c.state,
  };
}

/** Keeps a bundle section on bundle rules when the student has no charge. */
export function emptyBundlePlan(sectionId: string, currency: string): SectionFeePlan {
  return {
    id: `bundle:${sectionId}`,
    sectionId,
    effectiveFromYear: 2000,
    effectiveFromMonth: 1,
    monthlyFee: 0,
    currency,
    archivedAt: null,
    bundleState: "priced",
  };
}

export function hasBundlePlans(plans: readonly SectionFeePlan[]): boolean {
  return plans.some((p) => p.bundleState);
}

export type BundleChargeIndex = {
  /** True when the section belongs to the cohort with the active plan. */
  covers: (sectionId: string) => boolean;
  /** Bundle plans for that student and section, or `fallback` outside the cohort. */
  plansFor: (studentId: string, sectionId: string, fallback: SectionFeePlan[]) => SectionFeePlan[];
  charges: BundleMonthCharge[];
};

export const EMPTY_BUNDLE_CHARGES: BundleChargeIndex = {
  covers: () => false,
  plansFor: (_student, _section, fallback) => fallback,
  charges: [],
};

export function indexBundleCharges(
  sectionIds: string[],
  currency: string,
  charges: BundleMonthCharge[],
): BundleChargeIndex {
  const covered = new Set(sectionIds);
  const byKey = new Map<string, SectionFeePlan[]>();
  for (const c of charges) {
    const key = `${c.studentId}:${c.sectionId}`;
    byKey.set(key, [...(byKey.get(key) ?? []), bundleChargeToPlan(c)]);
  }
  return {
    covers: (sectionId) => covered.has(sectionId),
    plansFor: (studentId, sectionId, fallback) => {
      if (!covered.has(sectionId)) return fallback;
      return byKey.get(`${studentId}:${sectionId}`) ?? [emptyBundlePlan(sectionId, currency)];
    },
    charges,
  };
}
