import { BUNDLE_FORM_FIELDS } from "@/lib/billing/bundlePricing/bundleFormInput";
import { REGISTRATION_UNDECIDED_FORM_VALUE } from "@/lib/register/registrationSectionConstants";

interface BundleSectionHiddenFieldsProps {
  sectionIds: string[];
  bundleFormPresent: boolean;
  notes: string;
  discountRequested: boolean;
  classDate: string;
}

export function BundleSectionHiddenFields({
  sectionIds,
  bundleFormPresent,
  notes,
  discountRequested,
  classDate,
}: BundleSectionHiddenFieldsProps) {
  const [preferred = REGISTRATION_UNDECIDED_FORM_VALUE, ...additional] = sectionIds;
  return (
    <>
      <input type="hidden" name="preferred_section_id" value={preferred} />
      {additional.map((id) => (
        <input key={id} type="hidden" name="additional_section_ids" value={id} />
      ))}
      {bundleFormPresent ? (
        <>
          <input type="hidden" name={BUNDLE_FORM_FIELDS.present} value="1" />
          <input type="hidden" name={BUNDLE_FORM_FIELDS.notes} value={notes} />
          {discountRequested ? <input type="hidden" name={BUNDLE_FORM_FIELDS.discount} value="yes" /> : null}
          {classDate ? <input type="hidden" name={BUNDLE_FORM_FIELDS.classDate} value={classDate} /> : null}
        </>
      ) : null}
    </>
  );
}
