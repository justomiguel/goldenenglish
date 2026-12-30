import type { BundleAgreementSet } from "@/lib/billing/bundlePricing/buildBundleAgreementSets";
import { sumBundleAmounts } from "@/lib/billing/bundlePricing/bundleMoney";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import type { BundleChargeState, BundleReviewReason, BundleYearMonth } from "@/types/bundlePricing";

export type StudentBundleAgreementLineView = {
  sectionId: string;
  sectionName: string;
  amount: number;
  state: BundleChargeState;
};

export type StudentBundleAgreementSetView = {
  sectionKey: string;
  months: BundleYearMonth[];
  currency: string;
  status: "priced" | "needs_review";
  total: number;
  storedTotal: number;
  reasons: BundleReviewReason[];
  agreedTotal: number | null;
  lines: StudentBundleAgreementLineView[];
};

export type StudentBundleAgreementPanelData = {
  currency: string;
  sets: StudentBundleAgreementSetView[];
};

export type StudentBundleAgreementLoad =
  | { kind: "hidden" }
  | { kind: "error"; code: BundleErrorCode }
  | { kind: "ready"; data: StudentBundleAgreementPanelData };

/** Maps open agreement sets to the staff panel view. */
export function toStudentBundleAgreementPanel(
  sets: BundleAgreementSet[],
): StudentBundleAgreementPanelData {
  return {
    currency: sets[0]?.currency ?? "",
    sets: sets.map((set) => ({
      sectionKey: set.sectionKey,
      months: set.months,
      currency: set.currency,
      status: set.status,
      total: set.total,
      storedTotal: sumBundleAmounts(
        set.lines.map((line) => line.amount),
        set.currency,
      ),
      reasons: set.reasons,
      agreedTotal: set.agreedTotal,
      lines: set.lines.map((line) => ({
        sectionId: line.sectionId,
        sectionName: line.sectionName,
        amount: line.amount,
        state: line.state,
      })),
    })),
  };
}

/** True when stored month lines do not add up to the monthly total. */
export function bundleAgreementLinesDiffer(set: StudentBundleAgreementSetView): boolean {
  return set.status === "priced" && set.storedTotal !== set.total;
}
