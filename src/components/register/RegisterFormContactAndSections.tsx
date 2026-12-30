import { UserPlus } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { useBundleRegisterFormContext } from "@/components/register/BundleRegisterFormProvider";
import { RegisterFormSectionFields } from "@/components/register/RegisterFormSectionFields";
import type { RegistrationSectionPickerOption } from "@/lib/register/registrationSectionPicker";
import type { RegisterSectionMode } from "@/lib/settings/registerSectionMode";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import { RegisterPrivacyConsent } from "@/components/register/RegisterPrivacyConsent";
import {
  RegisterTutorFieldset,
  type RegisterTutorPrefillValues,
} from "@/components/register/RegisterTutorFieldset";
import { SectionEnrollmentLinkCard } from "@/components/register/SectionEnrollmentLinkCard";
import type { SectionEnrollmentLinkContext } from "@/lib/register/sectionEnrollmentLink";
import type { Dictionary } from "@/types/i18n";

interface RegisterFormContactAndSectionsProps {
  locale: string;
  dict: Dictionary["register"];
  busy: boolean;
  showTutor: boolean;
  showAdultContact: boolean;
  contactRequired?: boolean;
  defaultEmail?: string;
  defaultPhone?: string;
  tutorDefaultValues?: RegisterTutorPrefillValues | null;
  sectionOptions: Array<{ id: string; label: string } & Partial<RegistrationSectionPickerOption>>;
  selectedSectionIds: string[];
  onSelectedSectionIdsChange: (next: string[]) => void;
  enrollmentLink?: SectionEnrollmentLinkContext;
  sectionMode?: RegisterSectionMode;
  intent?: RegisterIntent;
  hidden?: boolean;
  submitType?: "submit" | "button";
  onContinue?: () => void;
}

export function RegisterFormContactAndSections({
  locale,
  dict,
  busy,
  showTutor,
  showAdultContact,
  contactRequired = true,
  defaultEmail = "",
  defaultPhone = "",
  tutorDefaultValues = null,
  sectionOptions,
  selectedSectionIds,
  onSelectedSectionIdsChange,
  enrollmentLink,
  sectionMode = "first_open",
  intent = "reserve",
  hidden = false,
  submitType = "submit",
  onContinue,
}: RegisterFormContactAndSectionsProps) {
  const bundleForm = useBundleRegisterFormContext();
  return (
    <div className={hidden ? "hidden" : "space-y-4"}>
      {showTutor ? (
        <p className="text-xs text-[var(--color-muted-foreground)]" role="note">
          {dict.studentEmailNotCollectedMinorLead}
        </p>
      ) : null}
      {showAdultContact ? (
        <>
          <div>
            <Label htmlFor="rg-em" required={contactRequired}>{dict.email}</Label>
            <Input
              id="rg-em"
              name="email"
              type="email"
              required={contactRequired}
              autoComplete="email"
              defaultValue={defaultEmail}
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
              defaultValue={defaultPhone}
              className="mt-1 w-full"
            />
          </div>
        </>
      ) : (
        <>
          <input type="hidden" name="email" value="" />
          <input type="hidden" name="phone" value="" readOnly aria-hidden />
        </>
      )}
      {showTutor ? (
        <RegisterTutorFieldset
          dict={dict}
          required={contactRequired}
          defaultValues={tutorDefaultValues}
        />
      ) : null}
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
        existingStudent={!contactRequired}
      />
      <RegisterPrivacyConsent
        locale={locale}
        label={dict.privacyConsent.label}
        linkLabel={dict.privacyConsent.link}
      />
      {hidden ? null : (
        <Button
          type={submitType}
          disabled={busy}
          isLoading={busy}
          className={bundleForm ? "min-h-11 w-full sm:w-auto" : undefined}
          onClick={submitType === "button" ? onContinue : undefined}
        >
          {!busy ? <UserPlus className="h-4 w-4 shrink-0" aria-hidden /> : null}
          {submitType === "button" ? dict.continue : dict.submit}
        </Button>
      )}
    </div>
  );
}
