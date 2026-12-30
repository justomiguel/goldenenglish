// REGRESSION CHECK: the pricing preview uses evaluateBundlePrice for a sample selection.
import { describe, expect, it } from "vitest";
import { previewBundlePrice } from "@/lib/billing/bundlePricing/previewBundlePrice";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

describe("previewBundlePrice", () => {
  it("returns null for an empty selection and a total for a sample", () => {
    const plan = bundlePlanFixture();
    expect(previewBundlePrice(plan, [])).toBeNull();
    const result = previewBundlePrice(plan, ["w1"]);
    expect(result?.total).toBe(30000);
  });
});
