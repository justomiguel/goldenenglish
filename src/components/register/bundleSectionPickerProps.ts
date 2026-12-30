import type { BundleSectionPickerModel } from "@/hooks/useBundleSectionPicker";
import type { BundleRegisterFormContext } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

export interface BundleSectionPickerProps {
  locale: string;
  context: BundleRegisterFormContext;
  picker: BundleSectionPickerModel;
  existingStudent: boolean;
}
