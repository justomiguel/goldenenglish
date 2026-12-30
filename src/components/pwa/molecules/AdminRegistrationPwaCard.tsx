"use client";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { RegistrationPageCheckbox } from "@/components/molecules/RegistrationPageCheckbox";
import type { Dictionary } from "@/types/i18n";
import type { AdminRegistrationRow } from "@/types/adminRegistration";
import { RegistrationExistingStudentBadge } from "@/components/dashboard/RegistrationExistingStudentBadge";
import { formatRegistrationLevelInterestDisplay } from "@/lib/register/formatRegistrationLevelInterestDisplay";
import { formatProfileNameSurnameFirst } from "@/lib/profile/formatProfileDisplayName";
import { formatCivilIsoDateForDisplay } from "@/lib/calendar/civilGregorianDate";
import { AdminRegistrationActionsSheet } from "@/components/pwa/molecules/AdminRegistrationActionsSheet";
import { AdminRegistrationMarkingDialog } from "@/components/dashboard/AdminRegistrationMarkingDialog";
import { AdminRegistrationPwaBundleLine } from "@/components/pwa/molecules/AdminRegistrationPwaBundleLine";
import { AdminRegistrationPwaCardFacts } from "@/components/pwa/molecules/AdminRegistrationPwaCardFacts";
import { useMarkContactedWithLoader } from "@/hooks/useMarkContactedWithLoader";
import type { CurrentCohortSection } from "@/lib/academics/currentCohort";
import { AdminRegistrationUniformExtras } from "@/components/dashboard/AdminRegistrationUniformExtras";
import { AdminRegistrationFamilyGuide } from "@/components/dashboard/AdminRegistrationFamilyGuide";
import type { RegistrationContactView } from "@/lib/register/resolveRegistrationContact";
type RegLabels = Dictionary["admin"]["registrations"];

export interface AdminRegistrationPwaCardProps {
  locale: string;
  r: AdminRegistrationRow;
  busy: boolean;
  labels: RegLabels;
  statusLabel: (status: string) => string;
  contact: RegistrationContactView;
  instituteName: string;
  onAccept: (row: AdminRegistrationRow) => void;
  onEdit: (row: AdminRegistrationRow) => void;
  onDelete: (row: AdminRegistrationRow) => void;
  onMarkContacted: (row: AdminRegistrationRow) => void;
  onRevertToNew: (row: AdminRegistrationRow) => void;
  onStartEnrollmentFee: (row: AdminRegistrationRow) => void;
  onStartJoinCharge: (row: AdminRegistrationRow) => void;
  cohortSections?: { id: string; label: string }[];
  selectedCohortId?: string | null;
  cycleStartsOn?: string | null;
  cycleEndsOn?: string | null;
  currentCohortSections?: CurrentCohortSection[];
  createSectionHref?: string | null;
  createSectionLabel?: string;
  onBusy?: (id: string | null) => void;
  onIntakeDone?: () => void;
  rowSelected?: boolean;
  onToggleSelected?: (id: string) => void;
  bundlePricing?: Dictionary["bundlePricing"];
}

export function AdminRegistrationPwaCard({
  locale,
  r,
  busy,
  labels,
  statusLabel,
  contact,
  instituteName,
  onEdit,
  onDelete,
  onMarkContacted,
  onStartEnrollmentFee,
  cohortSections = [],
  selectedCohortId,
  cycleStartsOn,
  cycleEndsOn,
  rowSelected = false,
  onToggleSelected,
  bundlePricing,
}: AdminRegistrationPwaCardProps) {
  const [actionsOpen, setActionsOpen] = useState(false);
  const marking = useMarkContactedWithLoader(onMarkContacted, () => setActionsOpen(false));
  const birthDisplay =
    formatCivilIsoDateForDisplay(locale, r.birth_date, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }) ?? labels.emptyValue;
  const phoneLine = contact.tutor?.phoneDisplay || contact.student?.phoneDisplay || "";
  const displayName = formatProfileNameSurnameFirst(r.first_name, r.last_name);
  const receivedDisplay = r.created_at
    ? new Date(r.created_at).toLocaleString(locale)
    : labels.emptyValue;

  return (
    <li
      className={
        r.requestedSectionFull
          ? "rounded-[var(--layout-border-radius)] border border-[var(--color-error)] bg-[color-mix(in_srgb,var(--color-error)_12%,var(--color-background))] p-3 shadow-sm"
          : "rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] p-3 shadow-sm"
      }
      aria-label={r.requestedSectionFull ? labels.requestedSectionFullAria : undefined}
    >
      {onToggleSelected ? (
        <RegistrationPageCheckbox
          checked={rowSelected}
          label={labels.funnel.selectRow.replaceAll("{{name}}", displayName)}
          onToggle={() => onToggleSelected(r.id)}
        />
      ) : null}
      <div className="space-y-2">
        <p className="break-words font-medium text-[var(--color-foreground)]">
          {displayName}
          {r.existingStudentId ? <RegistrationExistingStudentBadge labels={labels} /> : null}
          {contact.isMinor ? (
            <span className="ml-2 whitespace-nowrap rounded-full border border-[var(--color-border)] px-2 py-0.5 text-xs font-normal text-[var(--color-muted-foreground)]">
              {labels.minorMarker}
            </span>
          ) : null}
        </p>
        <AdminRegistrationPwaCardFacts
          r={r}
          labels={labels}
          statusLabel={statusLabel}
          contact={contact}
          instituteName={instituteName}
          birthDisplay={birthDisplay}
          receivedDisplay={receivedDisplay}
          intentDropIn={bundlePricing?.funnel.intentDropIn}
        />
        <AdminRegistrationPwaBundleLine locale={locale} summary={r.bundleSummary} copy={bundlePricing?.funnel} />
        <AdminRegistrationUniformExtras
          tenantExtras={r.tenantExtras}
          locale={locale}
          labels={labels}
        />
        <AdminRegistrationFamilyGuide
          tenantExtras={r.tenantExtras}
          labels={labels.mozarthitosGuide}
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 min-w-11 px-2"
            aria-label={labels.moreActionsAria.replace("{{name}}", displayName)}
            onClick={() => setActionsOpen(true)}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </div>
        <p className="truncate text-xs text-[var(--color-muted-foreground)]">
          {[formatRegistrationLevelInterestDisplay(labels, r.level_interest), birthDisplay, r.dni]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="truncate text-xs text-[var(--color-muted-foreground)]">
          {[phoneLine, r.email].filter(Boolean).join(" · ")}
        </p>
        <AdminRegistrationActionsSheet
          open={actionsOpen}
          onOpenChange={setActionsOpen}
          locale={locale}
          row={r}
          busy={busy}
          labels={labels}
          contact={contact}
          sections={cohortSections}
          selectedCohortId={selectedCohortId ?? undefined}
          cycleStartsOn={cycleStartsOn}
          cycleEndsOn={cycleEndsOn}
          onEdit={onEdit}
          onDelete={onDelete}
          onMarkContacted={marking.mark}
          onStartEnrollmentFee={onStartEnrollmentFee}
          onWork={marking.track}
          bundlePricing={bundlePricing}
        />
        <AdminRegistrationMarkingDialog
          open={marking.open}
          error={marking.error}
          onClose={marking.dismiss}
          titleId={`registration-marking-${r.id}`}
          title={marking.error ? labels.funnel.workingErrorTitle : labels.funnel.markingTitle}
          body={labels.funnel.markingBody}
        />
      </div>
    </li>
  );
}
