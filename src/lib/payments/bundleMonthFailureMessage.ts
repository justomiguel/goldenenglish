import { bundleFailureMessage, type BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";

export type BundleMonthFailureSource = { bundlePricing?: { errors?: BundleErrorCopy } };

export function isBundleMonthFailure(code: string | undefined): code is "bundle_included" | "bundle_month_review_pending" {
  return code === "bundle_included" || code === "bundle_month_review_pending";
}

/** Sentence for a bundle month that cannot be paid. Reads the copy only for those codes. */
export function bundleMonthFailureMessage(code: string | undefined, source?: BundleMonthFailureSource): string | null {
  if (!isBundleMonthFailure(code)) return null;
  const copy = source?.bundlePricing?.errors;
  return copy ? bundleFailureMessage(code, copy) : null;
}
