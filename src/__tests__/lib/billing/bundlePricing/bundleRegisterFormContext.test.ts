// REGRESSION CHECK: the public form receives only offered and included sections.
import { describe, expect, it } from "vitest";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { limitBundlePlanToOffered } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

describe("limitBundlePlanToOffered", () => {
  it("keeps offered sections, their inclusions, and their groups", () => {
    const plan = limitBundlePlanToOffered(bundlePlanFixture(), ["t1"]);
    expect(plan.sections.map((s) => s.id)).toEqual(["w4", "t1"]);
    expect(plan.groups.map((g) => g.id)).toEqual(["workshops", "tech"]);
  });
});
