"use client";

import { Filter } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { DropInMoveDialogs } from "@/components/molecules/DropInMoveDialogs";
import { TablePagination } from "@/components/molecules/TablePagination";
import { DropInAttendanceStaffActions } from "@/components/organisms/DropInAttendanceStaffActions";
import { useDropInBookingsList } from "@/hooks/useDropInBookingsList";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";
import type { DropInBookingsPage } from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { Dictionary } from "@/types/i18n";
import type { BundleSection, DropInStatus } from "@/types/bundlePricing";

interface DropInBookingsPanelProps {
  locale: string;
  cohortId: string;
  sections: BundleSection[];
  initial: DropInBookingsPage;
  copy: Dictionary["bundlePricing"]["setup"];
  statusCopy: Dictionary["bundlePricing"]["shared"]["dropInStatus"];
  errors: BundleErrorCopy;
}

const STATUSES: DropInStatus[] = ["pending_payment", "paid", "attended", "absent", "cancelled"];
const SELECT =
  "min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm";
const CELL = "py-2 pr-3";

export function DropInBookingsPanel({
  locale,
  cohortId,
  sections,
  initial,
  copy,
  statusCopy,
  errors,
}: DropInBookingsPanelProps) {
  const list = useDropInBookingsList({ locale, cohortId, initial });
  const { page, filters, moves } = list;
  const headers = [copy.colPerson, copy.colSection, copy.colDate, copy.colAmount, copy.colStatus, copy.colActions];
  return (
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--color-foreground)]">{copy.dropInTitle}</h3>
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.dropInLead}</p>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void list.apply();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label htmlFor="dropin-filter-section">{copy.filterSection}</Label>
            <select
              id="dropin-filter-section"
              className={SELECT}
              value={filters.sectionId}
              onChange={(e) => list.setFilter({ sectionId: e.target.value })}
            >
              <option value="">{copy.filterAll}</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="dropin-filter-status">{copy.filterStatus}</Label>
            <select
              id="dropin-filter-status"
              className={SELECT}
              value={filters.status}
              onChange={(e) => list.setFilter({ status: e.target.value as DropInStatus | "" })}
            >
              <option value="">{copy.filterAll}</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusCopy[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="dropin-filter-date">{copy.filterDate}</Label>
            <Input
              id="dropin-filter-date"
              type="date"
              value={filters.classDate}
              onChange={(e) => list.setFilter({ classDate: e.target.value })}
            />
          </div>
        </div>
        <Button type="submit" variant="secondary" isLoading={list.busy}>
          <Filter className="h-4 w-4" aria-hidden />
          {copy.applyFilters}
        </Button>
      </form>
      <BundleSetupFeedback error={list.error} errors={errors} />
      {page.rows.length === 0 ? (
        <p className="text-sm text-[var(--color-muted-foreground)]">{copy.emptyBookings}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-muted-foreground)]">
                {headers.map((header) => (
                  <th key={header} scope="col" className={`${CELL} font-medium`}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row) => (
                <tr key={row.id} className="border-b border-[var(--color-border)]">
                  <td className={CELL}>{row.personName}</td>
                  <td className={CELL}>{row.sectionName}</td>
                  <td className={CELL}>{formatBundleDate(row.classDate, locale)}</td>
                  <td className={CELL}>{formatMoneyLabel(row.amount, row.currency, locale)}</td>
                  <td className={CELL}>{statusCopy[row.status]}</td>
                  <td className="py-2">
                    <DropInAttendanceStaffActions
                      row={row}
                      busy={list.busy}
                      copy={copy}
                      onPay={() => moves.setPayTarget(row)}
                      onMove={(to) => void moves.move(row, to)}
                      onCancel={() => moves.setCancelTarget(row)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page.total > page.pageSize || page.page > 1 ? (
        <TablePagination
          page={page.page}
          pageSize={page.pageSize}
          totalCount={page.total}
          onPageChange={(next) => void list.goTo(next)}
          labels={{
            prev: copy.pagePrev,
            next: copy.pageNext,
            summary: fillBundleCopy(copy.pageSummary, {
              from: String((page.page - 1) * page.pageSize + 1),
              to: String(Math.min(page.page * page.pageSize, page.total)),
              total: String(page.total),
            }),
          }}
        />
      ) : null}
      <DropInMoveDialogs locale={locale} moves={moves} copy={copy} />
    </section>
  );
}
