import { describe, expect, it } from "vitest";
import { isEmptyBundlePlan } from "@/lib/billing/isEmptyBundlePlan";

// REGRESSION CHECK: a covered section with no month charge uses id `bundle:${sectionId}`.
// That placeholder must not be billed as a zero-fee exemption.

describe("isEmptyBundlePlan", () => {
  it("is true only for the tagged placeholder of that section", () => {
    expect(
      isEmptyBundlePlan({
        id: "bundle:sec-1",
        sectionId: "sec-1",
        bundleState: "priced",
      }),
    ).toBe(true);
  });

  it("is false for a stored charge, a legacy plan, or a missing tag", () => {
    expect(
      isEmptyBundlePlan({
        id: "bundle:stu:sec-1:2026-8",
        sectionId: "sec-1",
        bundleState: "priced",
      }),
    ).toBe(false);
    expect(
      isEmptyBundlePlan({
        id: "plan-1",
        sectionId: "sec-1",
      }),
    ).toBe(false);
  });
});
