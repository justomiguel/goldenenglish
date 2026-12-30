import type { ParentPaymentsPickerOptionLabels } from "@/lib/billing/formatParentPaymentsPickerOption";
import type { StudentMonthlyPaymentSectionRow } from "@/types/studentMonthlyPayments";

/** Adds `pricePending` only when a month waits for a price. Other summaries keep their shape. */
export function bundlePricePendingFlag(rows: readonly StudentMonthlyPaymentSectionRow[]): { pricePending?: true } {
  return rows.some((row) => row.cells.some((cell) => cell.status === "needs-review")) ? { pricePending: true } : {};
}

export function pickerLabelsForChild(
  labels: ParentPaymentsPickerOptionLabels,
  pricePending: boolean | undefined,
  pendingLabel: string | undefined,
): ParentPaymentsPickerOptionLabels {
  return pricePending && pendingLabel ? { ...labels, settled: `{name} — ${pendingLabel}` } : labels;
}
