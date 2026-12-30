"use client";

import { FileText } from "lucide-react";
import { resolveAdminBillingMonthChipVisual } from "@/lib/billing/adminBillingMonthCollectionVisual";
import type { AdminBillingMonthState } from "@/lib/billing/buildAdminBillingMonthGrid";
import { resolveMatrixScholarshipMarksFromPercents } from "@/lib/billing/resolveMatrixScholarshipMarks";
import {
  SECTION_COLLECTIONS_SCHOLARSHIP_PERCENT_CLASSES,
  sectionCollectionsMonthCellClasses,
} from "@/lib/billing/sectionCollectionsMonthCellClasses";
import { SECTION_COLLECTIONS_MONTH_STATUS_ICONS } from "@/lib/billing/sectionCollectionsMonthStatusIcons";
import type { StudentMonthlyPaymentCell } from "@/types/studentMonthlyPayments";
import { bundleMonthStatusLabel } from "@/lib/billing/bundleMonthStatusLabels";
import { useOptionalBundleMonthLabels } from "@/components/billing/BundleMonthLabels";

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function fallbackMonthState(month: number): AdminBillingMonthState {
  return {
    month,
    status: "unpaid",
    paymentId: null,
    recordedAmount: null,
    scholarshipPercent: null,
    selectable: true,
    revertSelectable: false,
    legacyFallback: false,
  };
}

export function recordPaymentMatrixScholarshipMarks(
  monthStates: AdminBillingMonthState[],
  collectionCells: StudentMonthlyPaymentCell[] | null | undefined,
  viewYear: number,
  todayYear: number,
  todayMonth: number,
) {
  const stateByMonth = new Map(monthStates.map((s) => [s.month, s]));
  const rawByMonth = MONTHS.map((m) => {
    const state = stateByMonth.get(m) ?? fallbackMonthState(m);
    const coll = collectionCells?.[m - 1];
    const vis = resolveAdminBillingMonthChipVisual(
      state,
      coll,
      viewYear,
      todayYear,
      todayMonth,
    );
    if (!vis.hasScholarshipDiscount) return null;
    const pct =
      coll?.scholarshipDiscountPercent != null
        ? coll.scholarshipDiscountPercent
        : state.scholarshipPercent;
    return pct != null && pct > 0 ? pct : null;
  });
  const cells = MONTHS.map((m) => {
    const state = stateByMonth.get(m) ?? fallbackMonthState(m);
    const vis = resolveAdminBillingMonthChipVisual(
      state,
      collectionCells?.[m - 1],
      viewYear,
      todayYear,
      todayMonth,
    );
    return { month: m, year: viewYear, status: vis.status };
  });
  return resolveMatrixScholarshipMarksFromPercents(rawByMonth, cells, viewYear);
}

export interface AdminRecordPaymentMonthlyMatrixCellsLabels {
  statusPaid: string;
  statusPending: string;
  statusRejected: string;
  statusExempt: string;
  statusUnpaid: string;
  statusOverdue: string;
  statusNoPlan: string;
  statusOutOfPeriod: string;
  scholarship: string;
  legacy: string;
  /** Opens student receipt in a new tab (pending + URL only). */
  viewReceipt: string;
}

export interface AdminRecordPaymentMonthlyMatrixCellsProps {
  viewYear: number;
  todayYear: number;
  todayMonth: number;
  monthShort: readonly string[];
  monthStates: AdminBillingMonthState[];
  collectionCells?: StudentMonthlyPaymentCell[] | null;
  selectedMonths: ReadonlySet<number>;
  onToggle: (month: number, next: boolean) => void;
  labels: AdminRecordPaymentMonthlyMatrixCellsLabels;
  disabled: boolean;
  stacked?: boolean;
}

export function AdminRecordPaymentMonthlyMatrixCells({
  viewYear,
  todayYear,
  todayMonth,
  monthShort,
  monthStates,
  collectionCells = null,
  selectedMonths,
  onToggle,
  labels,
  disabled,
  stacked = false,
}: AdminRecordPaymentMonthlyMatrixCellsProps) {
  const bundleLabels = useOptionalBundleMonthLabels();
  const stateByMonth = new Map(monthStates.map((s) => [s.month, s]));
  const scholarshipMarks = recordPaymentMatrixScholarshipMarks(
    monthStates,
    collectionCells,
    viewYear,
    todayYear,
    todayMonth,
  );

  return (
    <>
      {MONTHS.map((m) => {
        const on = selectedMonths.has(m);
        const state = stateByMonth.get(m) ?? fallbackMonthState(m);
        const coll = collectionCells?.[m - 1];
        const vis = resolveAdminBillingMonthChipVisual(state, coll, viewYear, todayYear, todayMonth);
        const scholarshipPct = scholarshipMarks.percentByMonth[m - 1];
        const showScholarshipMark = scholarshipPct != null;
        const cellClass = sectionCollectionsMonthCellClasses(
          vis.status,
          vis.isOverdue,
          showScholarshipMark,
        );
        const statusText =
          bundleMonthStatusLabel(vis.status, bundleLabels) ?? monthGridStatusLine(state, vis, labels);
        const receiptTrimmed =
          vis.status === "pending" && coll?.receiptSignedUrl != null
            ? String(coll.receiptSignedUrl).trim()
            : "";
        const showViewReceipt = receiptTrimmed.length > 0;
        const Icon = SECTION_COLLECTIONS_MONTH_STATUS_ICONS[vis.status];
        const disabledMonth = disabled || (!state.selectable && !state.revertSelectable);
        const aria = [
          monthShort[m - 1] ?? `M${m}`,
          statusText,
          scholarshipPct == null
            ? null
            : labels.scholarship.replace("{percent}", String(scholarshipPct)),
          state.legacyFallback ? labels.legacy : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <div
            key={m}
            className={
              stacked
                ? "flex w-full items-center gap-3"
                : "flex min-w-[2.5rem] flex-1 flex-col items-center gap-0.5"
            }
          >
            <span className={`font-medium text-[var(--color-muted-foreground)] ${stacked ? "w-16 shrink-0 text-left text-sm" : "w-full truncate text-center text-[10px]"}`}>
              {monthShort[m - 1]}
            </span>
            <button
              type="button"
              disabled={disabledMonth}
              onClick={() => onToggle(m, !on)}
              className={[
                "box-border inline-flex flex-col items-center justify-center rounded border font-semibold leading-none transition",
                stacked ? "min-h-11 w-full max-w-none flex-row justify-between px-3 text-sm" : "h-8 w-full min-w-[34px] max-w-[52px] text-[10px]",
                cellClass,
                on
                  ? "ring-2 ring-[var(--color-primary)] ring-offset-2 ring-offset-[var(--color-surface)]"
                  : "",
                disabledMonth
                  ? "cursor-not-allowed disabled:cursor-not-allowed disabled:opacity-100"
                  : "cursor-pointer",
              ].join(" ")}
              aria-pressed={on}
              aria-label={aria}
              title={aria}
            >
              {showScholarshipMark ? (
                <>
                  <span
                    className={`leading-none ${SECTION_COLLECTIONS_SCHOLARSHIP_PERCENT_CLASSES}`}
                  >
                    {String(scholarshipPct).replace(/\.0+$/, "")}%
                  </span>
                  <Icon className="mt-0.5 h-2.5 w-2.5" aria-hidden />
                </>
              ) : (
                <Icon className="h-3.5 w-3.5" aria-hidden />
              )}
            </button>
            <span
              className="w-full break-words text-center text-[9px] leading-tight text-[var(--color-muted-foreground)]"
              aria-hidden
            >
              {statusText}
            </span>
            {showViewReceipt ? (
              <a
                href={receiptTrimmed}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] max-w-full items-center justify-center gap-1 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--color-primary)] hover:bg-[var(--color-muted)]/25"
                onClick={(e) => e.stopPropagation()}
              >
                <FileText className="h-3 w-3 shrink-0" aria-hidden />
                {labels.viewReceipt}
              </a>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

function monthGridStatusLine(
  state: AdminBillingMonthState,
  vis: { status: StudentMonthlyPaymentCell["status"]; isOverdue: boolean },
  labels: AdminRecordPaymentMonthlyMatrixCellsLabels,
): string {
  if (state.legacyFallback) return labels.legacy;
  if (vis.status === "no-plan") return labels.statusNoPlan;
  if (vis.status === "out-of-period") return labels.statusOutOfPeriod;
  if (vis.status === "due" && vis.isOverdue) return labels.statusOverdue;
  if (vis.status === "due") return labels.statusUnpaid;
  if (vis.status === "approved") return labels.statusPaid;
  if (vis.status === "pending") return labels.statusPending;
  if (vis.status === "rejected") return labels.statusRejected;
  if (vis.status === "exempt") return labels.statusExempt;
  if (vis.status === "included" || vis.status === "needs-review") {
    return labels.statusNoPlan;
  }
  return labels.statusUnpaid;
}
