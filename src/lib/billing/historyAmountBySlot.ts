import type { StudentMonthlyPaymentsView } from "@/types/studentMonthlyPayments";

/**
 * Amount that the payment history shows for each slot.
 * A bundle month keeps the recorded amount, which can differ from the full charge.
 */
export function historyAmountBySlot(view: StudentMonthlyPaymentsView): Map<string, number> {
  const map = new Map<string, number>();
  for (const section of view.rows) {
    for (const cell of section.cells) {
      const amount = cell.bundleState ? cell.recordedAmount : cell.fullMonthExpectedAmount;
      if (amount == null) continue;
      map.set(`${section.sectionId}:${cell.year}:${cell.month}`, amount);
    }
  }
  return map;
}
