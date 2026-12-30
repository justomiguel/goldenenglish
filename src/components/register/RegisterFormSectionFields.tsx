"use client";

import { BundleSectionPickerEntry } from "@/components/register/BundleSectionPickerEntry";
import { useBundleRegisterFormContext } from "@/components/register/BundleRegisterFormProvider";
import { RegisterSectionMultiSelect } from "@/components/register/RegisterSectionMultiSelect";
import { RegisterSectionPicker } from "@/components/register/RegisterSectionPicker";
import { BUNDLE_FORM_FIELDS } from "@/lib/billing/bundlePricing/bundleFormInput";
import { bundlePickerApplies, filterTrialPlanSections } from "@/lib/billing/bundlePricing/bundlePickerSelection";
import type { RegistrationSectionPickerOption } from "@/lib/register/registrationSectionPicker";
import {
  resolveRegisterAssignedSectionLabel,
  resolveRegisterChoosableIds,
  resolveRegisterSectionPickerView,
} from "@/lib/register/resolveRegisterSectionPickerView";
import type { RegisterSectionMode } from "@/lib/settings/registerSectionMode";
import type { RegisterIntent } from "@/lib/settings/resolveRegisterIntent";
import type { SectionEnrollmentLinkContext } from "@/lib/register/sectionEnrollmentLink";
import type { Dictionary } from "@/types/i18n";

export function RegisterFormSectionFields({
  locale,
  dict,
  sectionOptions,
  selectedSectionIds,
  onSelectedSectionIdsChange,
  enrollmentLink,
  sectionMode = "first_open",
  intent = "reserve",
  existingStudent = false,
}: {
  locale: string;
  dict: Dictionary["register"];
  sectionOptions: Array<{ id: string; label: string } & Partial<RegistrationSectionPickerOption>>;
  selectedSectionIds: string[];
  onSelectedSectionIdsChange: (next: string[]) => void;
  enrollmentLink?: SectionEnrollmentLinkContext;
  sectionMode?: RegisterSectionMode;
  intent?: RegisterIntent;
  existingStudent?: boolean;
}) {
  const context = useBundleRegisterFormContext();
  const optionIds = sectionOptions.map((o) => o.id);
  const offeredIds = enrollmentLink ? [enrollmentLink.sectionId, ...optionIds] : optionIds;
  const trialIds = filterTrialPlanSections(offeredIds, context?.plan ?? null, intent);
  const visibleOptions =
    intent === "trial" && context?.plan
      ? sectionOptions.filter((option) => trialIds.includes(option.id))
      : sectionOptions;
  const bundleOn = bundlePickerApplies(context?.plan ?? null, trialIds);
  const trialHidden = intent === "trial" && Boolean(context?.plan) && trialIds.length === 0 && offeredIds.length > 0;
  const pickerView = resolveRegisterSectionPickerView({
    choosableIds: resolveRegisterChoosableIds(visibleOptions, intent),
    sectionMode,
  });
  const assignedSectionLabel = resolveRegisterAssignedSectionLabel({
    sectionOptions: visibleOptions,
    hiddenPreferredSectionId: pickerView.hiddenPreferredSectionId,
    showPicker: pickerView.showPicker,
    hasEnrollmentLink: Boolean(enrollmentLink),
  });

  if (context && trialHidden) {
    return (
      <p className="text-sm text-[var(--color-muted-foreground)]" role="status">
        <input type="hidden" name={BUNDLE_FORM_FIELDS.present} value="1" />
        {context.copy.picker.trialHidden}
      </p>
    );
  }
  if (context && bundleOn) {
    return (
      <BundleSectionPickerEntry
        locale={locale}
        context={context}
        options={sectionOptions}
        selectedIds={selectedSectionIds}
        onSelectedIdsChange={onSelectedSectionIdsChange}
        lockedSectionId={enrollmentLink?.sectionId ?? null}
        existingStudent={existingStudent}
      />
    );
  }

  if (enrollmentLink) {
    return (
      <RegisterSectionMultiSelect
        dict={dict}
        sectionOptions={visibleOptions}
        selectedIds={selectedSectionIds}
        onChange={onSelectedSectionIdsChange}
        lockedPreferredId={enrollmentLink.sectionId}
      />
    );
  }
  if (pickerView.showPicker) {
    return (
      <RegisterSectionPicker
        dict={dict}
        options={visibleOptions}
        intent={intent}
        selectedIds={selectedSectionIds}
        onChange={onSelectedSectionIdsChange}
      />
    );
  }
  return (
    <>
      <input type="hidden" name="preferred_section_id" value={pickerView.hiddenPreferredSectionId} readOnly />
      {assignedSectionLabel ? (
        <p className="text-sm text-[var(--color-muted-foreground)]" role="note">
          {dict.assignedSectionLine.replace("{section}", assignedSectionLabel)}
        </p>
      ) : null}
    </>
  );
}
