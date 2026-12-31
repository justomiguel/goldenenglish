import { UserPlus } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { useBundleRegisterFormContext } from "@/components/register/BundleRegisterFormProvider";
import { RegisterFormSectionFields } from "@/components/register/RegisterFormSectionFields";
import type { RegisterPersonField, RegisterPersonValues } from "@/lib/register/registerDocumentPrefill";
import type { RegistrationSectionPickerOption } from "@/lib/register/registrationSectionPicker";
import type { RegisterSectionMode } from "@/lib/settings/registerSectionMode";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import { RegisterPrivacyConsent } from "@/components/register/RegisterPrivacyConsent";
import { RegisterTutorFieldset } from "@/components/register/RegisterTutorFieldset";
import { SectionEnrollmentLinkCard } from "@/components/register/SectionEnrollmentLinkCard";
import type { SectionEnrollmentLinkContext } from "@/lib/register/sectionEnrollmentLink";
import type { Dictionary } from "@/types/i18n";

interface RegisterFormContactAndSectionsProps {
  locale: string;
  dict: Dictionary["register"];
  busy: boolean;
  isMinor: boolean;
  /** The document belongs to a student of this institute. Contact data is then optional. */
  existingStudent: boolean;
  person: RegisterPersonValues;
  onPersonChange: (field: RegisterPersonField, value: string) => void;
  sectionOptions: Array<{ id: string; label: string } & Partial<RegistrationSectionPickerOption>>;
  selectedSectionIds: string[];
  onSelectedSectionIdsChange: (next: string[]) => void;
  enrollmentLink?: SectionEnrollmentLinkContext;
  sectionMode?: RegisterSectionMode;
  intent?: RegisterIntent;
}

export function RegisterFormContactAndSections({
  locale,
  dict,
  busy,
  isMinor,
  existingStudent,
  person,
  onPersonChange,
  sectionOptions,
  selectedSectionIds,
  onSelectedSectionIdsChange,
  enrollmentLink,
  sectionMode = "first_open",
  intent = "reserve",
}: RegisterFormContactAndSectionsProps) {
  const bundleForm = useBundleRegisterFormContext();
  const contactRequired = !existingStudent;
  return (
    <div className="space-y-4">
      {isMinor ? (
        <>
          <p className="text-xs text-[var(--color-muted-foreground)]" role="note">
            {dict.studentEmailNotCollectedMinorLead}
          </p>
          <input type="hidden" name="email" value="" />
          <input type="hidden" name="phone" value="" readOnly aria-hidden />
          <RegisterTutorFieldset
            dict={dict}
            required={contactRequired}
            person={person}
            onPersonChange={onPersonChange}
          />
        </>
      ) : (
        <>
          <div>
            <Label htmlFor="rg-em" required={contactRequired}>{dict.email}</Label>
            <Input
              id="rg-em"
              name="email"
              type="email"
              required={contactRequired}
              autoComplete="email"
              value={person.email}
              onChange={(e) => onPersonChange("email", e.target.value)}
              className="mt-1 w-full"
            />
          </div>
          <div>
            <Label htmlFor="rg-ph" required={contactRequired}>{dict.phone}</Label>
            <Input
              id="rg-ph"
              name="phone"
              required={contactRequired}
              autoComplete="tel"
              value={person.phone}
              onChange={(e) => onPersonChange("phone", e.target.value)}
              className="mt-1 w-full"
            />
          </div>
        </>
      )}
      {enrollmentLink ? (
        <SectionEnrollmentLinkCard link={enrollmentLink} labels={dict.sectionLink} />
      ) : null}
      <RegisterFormSectionFields
        locale={locale}
        dict={dict}
        sectionOptions={sectionOptions}
        selectedSectionIds={selectedSectionIds}
        onSelectedSectionIdsChange={onSelectedSectionIdsChange}
        enrollmentLink={enrollmentLink}
        sectionMode={sectionMode}
        intent={intent}
        existingStudent={existingStudent}
      />
      <RegisterPrivacyConsent
        locale={locale}
        label={dict.privacyConsent.label}
        linkLabel={dict.privacyConsent.link}
      />
      <Button
        type="submit"
        disabled={busy}
        isLoading={busy}
        className={bundleForm ? "min-h-11 w-full sm:w-auto" : undefined}
      >
        {!busy ? <UserPlus className="h-4 w-4 shrink-0" aria-hidden /> : null}
        {dict.submit}
      </Button>
    </div>
  );
}
