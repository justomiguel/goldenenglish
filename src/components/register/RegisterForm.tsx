"use client";

import { useCallback, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { submitRegistrationForm } from "@/components/register/registerFormHandlers";
import { RegisterDocumentLookupStatus } from "@/components/register/RegisterDocumentLookupStatus";
import { RegisterFormContactAndSections } from "@/components/register/RegisterFormContactAndSections";
import { RegisterStudentFieldset } from "@/components/register/RegisterStudentFieldset";
import { RegisterSuccessDialog } from "@/components/molecules/RegisterSuccessDialog";
import { useRegisterDniDraft } from "@/hooks/useRegisterDniDraft";
import { useRegisterDocumentLookup } from "@/hooks/useRegisterDocumentLookup";
import { useRegisterPerson } from "@/hooks/useRegisterPerson";
import { fullYearsFromIsoDate } from "@/lib/register/ageFromBirthDate";
import type { LookupRegistrationStudentFound } from "@/lib/register/lookupRegistrationStudent";
import type { SectionEnrollmentLinkContext } from "@/lib/register/sectionEnrollmentLink";
import type { Dictionary } from "@/types/i18n";
import type { RegistrationExtrasPackId } from "@/lib/register/packs/extrasPackForTemplateKind";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import { initialRegisterSelectedSectionIds, resolveRegisterChoosableIds } from "@/lib/register/resolveRegisterSectionPickerView";
import type { RegisterSectionMode } from "@/lib/settings/registerSectionMode";

const PUBLIC_FORM_CLASS =
  "w-full min-w-0 space-y-4 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-[var(--shadow-card)] ring-1 ring-[var(--color-primary)]/[0.06]";
const EMBEDDED_FORM_CLASS = "w-full min-w-0 space-y-4";
interface RegisterFormProps {
  locale: string;
  dict: Dictionary["register"];
  legalAgeMajority: number;
  sectionOptions: { id: string; label: string }[];
  enrollmentLink?: SectionEnrollmentLinkContext;
  extrasPack?: RegistrationExtrasPackId | null;
  intent?: RegisterIntent;
  embedded?: boolean;
  onRegistered?: () => void;
  onLeave?: () => void;
  sectionMode?: RegisterSectionMode;
  /** Tenant-specific hidden fields rendered inside the form (e.g. a pack tag). */
  formExtras?: ReactNode;
}

export function RegisterForm({
  locale,
  dict,
  legalAgeMajority,
  sectionOptions,
  enrollmentLink,
  extrasPack = null,
  intent = "reserve",
  embedded = false,
  onRegistered,
  onLeave,
  sectionMode = "first_open",
  formExtras = null,
}: RegisterFormProps) {
  const { dni, setDni, clearDraft } = useRegisterDniDraft(locale, intent);
  const { person, match, setField, applyMatch, clearMatch, reset: resetPerson } = useRegisterPerson();
  // A submit that waits for the lookup reads the form right after the match.
  const onMatch = useCallback(
    (found: LookupRegistrationStudentFound) => flushSync(() => applyMatch(found)),
    [applyMatch],
  );
  const lookup = useRegisterDocumentLookup({ dni, onMatch, onClear: clearMatch });
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<"error" | "muted">("error");
  const [busy, setBusy] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedSectionIds, setSelectedSectionIds] = useState<string[]>(() =>
    initialRegisterSelectedSectionIds({
      choosableIds: resolveRegisterChoosableIds(sectionOptions, intent),
      sectionMode,
      hasEnrollmentLink: Boolean(enrollmentLink),
    }),
  );

  const formDict = intent === "trial" ? { ...dict, submit: dict.trial.submit } : dict;
  const isMinor =
    person.birthDate.length === 10 && fullYearsFromIsoDate(person.birthDate) < legalAgeMajority;

  function resetOutcome() {
    setSuccessOpen(false);
    clearDraft();
    resetPerson();
    setSelectedSectionIds([]);
  }

  function onDniBlur(value: string) {
    // Browser autofill can set the value without a change event.
    if (value.trim() !== dni) setDni(value);
    void lookup.settle(value);
  }

  function onSubmit(e: Parameters<typeof submitRegistrationForm>[0]) {
    return submitRegistrationForm(e, {
      dict,
      locale,
      extrasPack,
      intent,
      enrollmentLink,
      settleLookup: lookup.settle,
      setBusy,
      setMsg,
      setMsgTone,
      resetOutcome,
      setSuccessOpen,
      onRegistered,
      navigate: embedded ? undefined : (path) => window.location.assign(path),
      setSuccessMessage,
    });
  }

  return (
    <>
      <RegisterSuccessDialog
        locale={locale}
        open={successOpen}
        onOpenChange={setSuccessOpen}
        dict={dict}
        onHome={onLeave}
        message={successMessage}
      />
      <form
        onSubmit={onSubmit}
        data-extras-pack={extrasPack ?? "none"}
        className={embedded ? EMBEDDED_FORM_CLASS : PUBLIC_FORM_CLASS}
      >
        <input type="hidden" name="intent" value={intent} />
        {formExtras}
        <RegisterStudentFieldset
          locale={locale}
          dict={formDict}
          dni={dni}
          onDniChange={setDni}
          onDniBlur={onDniBlur}
          person={person}
          onPersonChange={setField}
          lookupStatus={
            <RegisterDocumentLookupStatus
              dict={formDict}
              status={lookup.status}
              failureCode={lookup.failureCode}
              match={match}
            />
          }
        />
        <RegisterFormContactAndSections
          locale={locale}
          dict={formDict}
          busy={busy}
          isMinor={isMinor}
          existingStudent={match !== null}
          person={person}
          onPersonChange={setField}
          sectionOptions={sectionOptions}
          selectedSectionIds={selectedSectionIds}
          onSelectedSectionIdsChange={setSelectedSectionIds}
          enrollmentLink={enrollmentLink}
          sectionMode={sectionMode}
          intent={intent}
        />
        {msg ? (
          <p
            className={
              msgTone === "muted"
                ? "text-sm text-[var(--color-muted-foreground)]"
                : "text-sm text-[var(--color-error)]"
            }
            role="alert"
          >
            {msg}
          </p>
        ) : null}
      </form>
    </>
  );
}
