import { describe, expect, it } from "vitest";
import { bundleMonthFailureMessage, isBundleMonthFailure } from "@/lib/payments/bundleMonthFailureMessage";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: other failure codes never read the bundle copy.

describe("bundleMonthFailureMessage", () => {
  it("names the cause and the code", () => {
    const text = bundleMonthFailureMessage("bundle_included", dictEn);
    expect(text).toContain(dictEn.bundlePricing.errors.codes.bundle_included);
    expect(text).toContain("bundle_included");
    expect(isBundleMonthFailure("bundle_month_review_pending")).toBe(true);
  });

  it("ignores other codes and missing copy", () => {
    const source = { get bundlePricing(): never { throw new Error("read"); } };
    expect(bundleMonthFailureMessage("no_plan", source)).toBeNull();
    expect(bundleMonthFailureMessage("bundle_included")).toBeNull();
  });
});
