import { taggedSectionMonthlyFee } from "@/lib/billing/taggedSectionMonthlyFee";
import type { SectionCollectionsView } from "@/types/sectionCollections";

// REGRESSION CHECK: a one-student collections action uses that student's bundle charge.

export type CollectionsActionReferenceFee = {
  amount: number | null;
  currency: string | null;
};

/** Amount for a collections action. One selected student uses that student's charge. */
export function collectionsActionReferenceFee(
  view: SectionCollectionsView,
  studentIds: readonly string[],
): CollectionsActionReferenceFee {
  if (studentIds.length === 1) {
    const student = view.students.find((row) => row.studentId === studentIds[0]);
    const plan = student?.row.currentPlan ?? null;
    if (plan?.bundleState) return taggedSectionMonthlyFee(plan);
  }
  return {
    amount: view.referenceMonthlyFeeAmount,
    currency: view.referenceMonthlyFeeCurrency,
  };
}
