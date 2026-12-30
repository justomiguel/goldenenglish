"use client";

import { SurfaceMountGate } from "@/components/molecules/SurfaceMountGate";
import { BundleSectionHiddenFields } from "@/components/register/BundleSectionHiddenFields";
import { BundleSectionPickerDesktop } from "@/components/register/BundleSectionPickerDesktop";
import { BundleSectionPickerPwa } from "@/components/register/BundleSectionPickerPwa";
import { useBundleSectionPicker } from "@/hooks/useBundleSectionPicker";
import type { BundlePickerOption } from "@/lib/billing/bundlePricing/bundlePickerRows";
import type { BundleRegisterFormContext } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

interface BundleSectionPickerEntryProps {
  locale: string;
  context: BundleRegisterFormContext;
  options: BundlePickerOption[];
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
  lockedSectionId: string | null;
  existingStudent: boolean;
}

export function BundleSectionPickerEntry({
  locale,
  context,
  existingStudent,
  ...selection
}: BundleSectionPickerEntryProps) {
  const picker = useBundleSectionPicker({ context, locale, ...selection });
  const { data } = picker;
  const shared = { locale, context, picker, existingStudent };
  return (
    <div data-bundle-picker className="py-2 text-[var(--color-foreground)]">
      <BundleSectionHiddenFields
        sectionIds={data.selectedIds}
        bundleFormPresent={data.bundleFormPresent}
        notes={data.notes}
        discountRequested={data.discountRequested}
        classDate={data.classDate}
      />
      <SurfaceMountGate
        skeleton={<div className="min-h-64 rounded-[var(--layout-border-radius)] bg-[var(--color-muted)]" />}
        desktop={<BundleSectionPickerDesktop {...shared} />}
        narrow={() => <BundleSectionPickerPwa {...shared} />}
      />
    </div>
  );
}
