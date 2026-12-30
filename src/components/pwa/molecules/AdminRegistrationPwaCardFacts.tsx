import { RegistrationContactCell } from "@/components/dashboard/RegistrationContactCell";
import { AdminRegistrationReceiptLink } from "@/components/dashboard/AdminRegistrationReceiptLink";
import { formatRegistrationLevelInterestDisplay } from "@/lib/register/formatRegistrationLevelInterestDisplay";
import { registrationIntentLabel } from "@/lib/register/registrationIntentLabel";
import type { RegistrationContactView } from "@/lib/register/resolveRegistrationContact";
import type { AdminRegistrationRow } from "@/types/adminRegistration";
import type { Dictionary } from "@/types/i18n";

type RegLabels = Dictionary["admin"]["registrations"];

export function AdminRegistrationPwaCardFacts({
  r,
  labels,
  statusLabel,
  contact,
  instituteName,
  birthDisplay,
  receivedDisplay,
  intentDropIn,
}: {
  r: AdminRegistrationRow;
  labels: RegLabels;
  statusLabel: (status: string) => string;
  contact: RegistrationContactView;
  instituteName: string;
  birthDisplay: string;
  receivedDisplay: string;
  intentDropIn?: string;
}) {
  return (
    <>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--color-muted-foreground)]">
            {labels.phoneStudent}
          </p>
          <RegistrationContactCell
            entry={contact.student}
            contactName={r.first_name}
            instituteName={instituteName}
            labels={labels}
          />
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--color-muted-foreground)]">
            {labels.phoneTutor}
          </p>
          <RegistrationContactCell
            entry={contact.tutor}
            contactName={r.tutor_name ?? r.first_name}
            instituteName={instituteName}
            labels={labels}
          />
        </div>
      </div>
      <dl className="grid gap-1 text-sm text-[var(--color-muted-foreground)]">
        <div className="flex flex-wrap gap-x-2 gap-y-0.5">
          <dt className="sr-only">{labels.email}</dt>
          <dd className="break-all">{r.email}</dd>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <span>
            <span className="text-[var(--color-foreground)]">{labels.dni}: </span>
            {r.dni}
          </span>
          <span>
            <span className="text-[var(--color-foreground)]">{labels.intentColumn}: </span>
            {registrationIntentLabel({ ...labels, intentDropIn }, r.intent)}
          </span>
          <span>
            <span className="text-[var(--color-foreground)]">{labels.level}: </span>
            {r.status === "enrolled"
              ? (r.activeSectionNames ?? []).join(", ") || labels.emptyValue
              : formatRegistrationLevelInterestDisplay(labels, r.level_interest)}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <span>
            <span className="text-[var(--color-foreground)]">{labels.birthDate}: </span>
            {birthDisplay}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <span>
            <span className="text-[var(--color-foreground)]">{labels.status}: </span>
            {r.status === "new" ? (
              <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-[0.7rem] font-bold text-[var(--color-accent-foreground)]">
                {labels.new}
              </span>
            ) : (
              statusLabel(r.status)
            )}
          </span>
          <span>
            <span className="text-[var(--color-foreground)]">{labels.received}: </span>
            {receivedDisplay}
          </span>
          {r.enrollmentFeeFamilyClaim === "cash" ? (
            <span className="inline-flex w-fit items-center rounded-full bg-[var(--color-accent)]/15 px-2 py-0.5 text-xs font-medium text-[var(--color-foreground)]">
              {labels.intake.cashClaimed}
            </span>
          ) : null}
          {r.enrollmentFeeReceiptPath ? (
            <AdminRegistrationReceiptLink
              registrationId={r.id}
              label={labels.intake.viewReceipt}
            />
          ) : null}
        </div>
      </dl>
    </>
  );
}
