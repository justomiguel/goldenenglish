import { describe, expect, it } from "vitest";
import { bundleMonthLabelsFromDict } from "@/lib/billing/bundleMonthLabelsFromDict";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: missing copy leaves labels unset so existing screens keep their fallback.

describe("bundleMonthLabelsFromDict", () => {
  it("reads shared included and pricePending copy", () => {
    expect(bundleMonthLabelsFromDict(dictEn)).toEqual({
      included: dictEn.bundlePricing.shared.included,
      pricePending: dictEn.bundlePricing.shared.pricePending,
      includedHint: dictEn.bundlePricing.billing.includedHint,
      pricePendingHint: dictEn.bundlePricing.billing.pricePendingHint,
      includedSection: dictEn.bundlePricing.billing.includedSection,
    });
  });

  it("keeps the short labels when the hints are missing", () => {
    const shared = { included: "A", pricePending: "B" };
    expect(bundleMonthLabelsFromDict({ bundlePricing: { shared } })).toEqual(shared);
  });

  it("returns undefined when either sentence is missing", () => {
    expect(bundleMonthLabelsFromDict({})).toBeUndefined();
    expect(bundleMonthLabelsFromDict({ bundlePricing: { shared: { included: "Included" } } })).toBeUndefined();
  });
});
