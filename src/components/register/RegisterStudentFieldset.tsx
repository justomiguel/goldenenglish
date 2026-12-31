import type { ReactNode } from "react";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { RegisterBirthDateDayPicker } from "@/components/molecules/RegisterBirthDateDayPicker";
import type { RegisterPersonField, RegisterPersonValues } from "@/lib/register/registerDocumentPrefill";
import type { Dictionary } from "@/types/i18n";

interface RegisterStudentFieldsetProps {
  locale: string;
  dict: Dictionary["register"];
  dni: string;
  onDniChange: (value: string) => void;
  onDniBlur: (value: string) => void;
  person: RegisterPersonValues;
  onPersonChange: (field: RegisterPersonField, value: string) => void;
  /** Result of the document lookup, under the document field. */
  lookupStatus: ReactNode;
}

export function RegisterStudentFieldset({
  locale,
  dict,
  dni,
  onDniChange,
  onDniBlur,
  person,
  onPersonChange,
  lookupStatus,
}: RegisterStudentFieldsetProps) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-semibold text-[var(--color-foreground)]">
        {dict.studentSectionTitle}
      </legend>
      <p className="text-xs text-[var(--color-muted-foreground)]">{dict.dniStepLead}</p>
      <div>
        <Label htmlFor="rg-dni" required>{dict.dni}</Label>
        <Input
          id="rg-dni"
          name="dni"
          required
          autoComplete="off"
          value={dni}
          onChange={(e) => onDniChange(e.target.value)}
          onBlur={(e) => onDniBlur(e.target.value)}
          aria-describedby="rg-dni-hint rg-dni-status"
          className="mt-1 w-full"
        />
        <p id="rg-dni-hint" className="mt-1 text-xs text-[var(--color-muted-foreground)]">
          {dict.documentIdFormatHint}
        </p>
        {lookupStatus}
      </div>
      <div>
        <Label htmlFor="rg-fn" required>{dict.firstName}</Label>
        <Input
          id="rg-fn"
          name="first_name"
          required
          autoComplete="given-name"
          value={person.firstName}
          onChange={(e) => onPersonChange("firstName", e.target.value)}
          className="mt-1 w-full"
        />
      </div>
      <div>
        <Label htmlFor="rg-ln" required>{dict.lastName}</Label>
        <Input
          id="rg-ln"
          name="last_name"
          required
          autoComplete="family-name"
          value={person.lastName}
          onChange={(e) => onPersonChange("lastName", e.target.value)}
          className="mt-1 w-full"
        />
      </div>
      <input type="hidden" name="birth_date" value={person.birthDate} readOnly aria-hidden />
      <RegisterBirthDateDayPicker
        locale={locale}
        birthDateLegendRequired
        labels={{
          birthDate: dict.birthDate,
          birthMonth: dict.birthMonth,
          birthYear: dict.birthYear,
          birthDay: dict.birthDay,
          birthDayPlaceholder: dict.birthDayPlaceholder,
          birthDateHint: dict.birthDateHint,
          birthDatePickPrompt: dict.birthDatePickPrompt,
          birthDatePickedAnnouncement: dict.birthDatePickedAnnouncement,
        }}
        value={person.birthDate}
        onChange={(value) => onPersonChange("birthDate", value)}
      />
    </fieldset>
  );
}
