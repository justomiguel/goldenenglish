import type { BundleMonthStatusLabels } from "@/lib/billing/bundleMonthStatusLabels";

type DictLike = {
  bundlePricing?: {
    shared?: {
      included?: string;
      pricePending?: string;
    };
    billing?: {
      includedHint?: string;
      pricePendingHint?: string;
      includedSection?: string;
    };
  };
};

/** Reads shared bundle month labels. Missing copy leaves the labels unset. */
export function bundleMonthLabelsFromDict(dict: DictLike): BundleMonthStatusLabels | undefined {
  const included = dict.bundlePricing?.shared?.included;
  const pricePending = dict.bundlePricing?.shared?.pricePending;
  if (!included || !pricePending) return undefined;
  const billing = dict.bundlePricing?.billing;
  if (!billing) return { included, pricePending };
  const { includedHint, pricePendingHint, includedSection } = billing;
  return { included, pricePending, includedHint, pricePendingHint, includedSection };
}
