import { isIncludedOnlyRow } from "@/lib/billing/bundleStripFocus";
import type {
  StudentMonthlyPaymentCellStatus,
  StudentMonthlyPaymentSectionRow,
} from "@/types/studentMonthlyPayments";

export type BundleMonthStatusLabels = {
  included: string;
  pricePending: string;
  includedHint?: string;
  pricePendingHint?: string;
  includedSection?: string;
};

export function isBundleMonthStatus(status: StudentMonthlyPaymentCellStatus): boolean {
  return status === "included" || status === "needs-review";
}

/** Returns the bundle status sentence, or null when the status is not a bundle state. */
export function bundleMonthStatusLabel(
  status: StudentMonthlyPaymentCellStatus,
  labels?: BundleMonthStatusLabels,
): string | null {
  if (!labels) return null;
  if (status === "included") return labels.included;
  if (status === "needs-review") return labels.pricePending;
  return null;
}

/** Explains why the person cannot pay this month. */
export function bundleMonthHint(
  status: StudentMonthlyPaymentCellStatus,
  labels?: BundleMonthStatusLabels,
): string | null {
  if (!labels || !isBundleMonthStatus(status)) return null;
  return status === "included"
    ? (labels.includedHint ?? labels.included)
    : (labels.pricePendingHint ?? labels.pricePending);
}

/** One line under the section name. */
export function bundleSectionNote(
  row: StudentMonthlyPaymentSectionRow,
  labels?: BundleMonthStatusLabels,
): string | null {
  if (!labels) return null;
  if (isIncludedOnlyRow(row)) return labels.includedSection ?? labels.included;
  return row.cells.some((cell) => cell.status === "needs-review") ? labels.pricePending : null;
}
