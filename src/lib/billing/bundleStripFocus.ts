import type {
  StudentMonthlyPaymentCell,
  StudentMonthlyPaymentSectionRow,
  StudentMonthlyPaymentsView,
} from "@/types/studentMonthlyPayments";

const OPEN = new Set<StudentMonthlyPaymentCell["status"]>(["due", "rejected", "pending", "needs-review"]);

export function isBundleRow(row: StudentMonthlyPaymentSectionRow): boolean {
  return row.cells.some((cell) => cell.bundleState);
}

/** True when every charged month of the row is included in another class. */
export function isIncludedOnlyRow(row: StudentMonthlyPaymentSectionRow): boolean {
  const charged = row.cells.filter((cell) => cell.bundleState);
  return charged.length > 0 && charged.every((cell) => cell.status === "included");
}

/** Earliest open bundle month. Without one, the earliest charged month. */
export function pickBundleFocus(rows: readonly StudentMonthlyPaymentSectionRow[]) {
  const cells = rows
    .flatMap((row) => row.cells.filter((c) => c.bundleState).map((cell) => ({ sectionId: row.sectionId, cell })))
    .sort((a, b) => a.cell.year * 12 + a.cell.month - (b.cell.year * 12 + b.cell.month));
  const pick =
    cells.find((c) => OPEN.has(c.cell.status)) ??
    cells.find((c) => c.cell.status !== "included") ??
    cells[0];
  return pick ? { sectionId: pick.sectionId, month: pick.cell.month } : null;
}

/** Year label for the summary. It moves only when every row shows a later year. */
export function bundleSummaryYear(view: StudentMonthlyPaymentsView): number {
  const years = view.rows.map((row) => (isBundleRow(row) ? (row.cells[0]?.year ?? view.todayYear) : view.todayYear));
  return years.length > 0 ? Math.max(view.todayYear, Math.min(...years)) : view.todayYear;
}
