import { describe, expect, it } from "vitest";
import {
  parseBundleAmount,
  validateBundleGroup,
  validateBundleInclusions,
  type BundleGroupInput,
} from "@/lib/billing/bundlePricing/validateBundlePlan";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: staff cannot save a group or an inclusion that the engine cannot price.

const group = (over: Partial<BundleGroupInput> = {}): BundleGroupInput => ({
  name: "Talleres",
  description: "4 clases",
  role: "addon",
  unit: "weekly_slot",
  tiers: [
    { units: 2, amount: 48000 },
    { units: 1, amount: 30000 },
  ],
  addonAmount: 15000,
  reviewWithOtherPrograms: false,
  ...over,
});

describe("validateBundlePlan", () => {
  it("parses amounts that fit the currency scale", () => {
    expect(parseBundleAmount("", "CLP")).toBeNull();
    expect(parseBundleAmount(null, "CLP")).toBeNull();
    expect(parseBundleAmount(true, "CLP")).toBeNull();
    expect(parseBundleAmount("nope", "CLP")).toBeNull();
    expect(parseBundleAmount(1_000_000_001, "CLP")).toBeNull();
    expect(parseBundleAmount(0, "CLP")).toBe(0);
    expect(parseBundleAmount(0, "CLP", false)).toBeNull();
    expect(parseBundleAmount(-1, "CLP")).toBeNull();
    expect(parseBundleAmount("15000.4", "CLP")).toBe(15000);
    expect(parseBundleAmount(10.126, "USD")).toBe(10.13);
  });

  it("accepts a valid group and sorts its tiers", () => {
    const result = validateBundleGroup(group(), "CLP");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.group.tiers.map((t) => t.units)).toEqual([1, 2]);
    expect(result.group.addonAmount).toBe(15000);
    expect(result.group.reviewWithOtherPrograms).toBe(false);
  });

  it("rejects invalid group fields", () => {
    expect(validateBundleGroup(group({ name: "  " }), "CLP")).toEqual({ ok: false, code: "bundle_group_name_required" });
    expect(validateBundleGroup(group({ name: "x".repeat(81) }), "CLP")).toEqual({
      ok: false,
      code: "bundle_group_name_required",
    });
    expect(validateBundleGroup(group({ role: "other" as BundleGroupInput["role"] }), "CLP").ok).toBe(false);
    expect(validateBundleGroup(group({ unit: "hour" as BundleGroupInput["unit"] }), "CLP").ok).toBe(false);
    expect(validateBundleGroup(group({ description: "x".repeat(201) }), "CLP")).toEqual({
      ok: false,
      code: "bundle_request_invalid",
    });
    expect(validateBundleGroup(group({ tiers: [] }), "CLP")).toEqual({ ok: false, code: "bundle_tier_invalid" });
    expect(validateBundleGroup(group({ tiers: [{ units: 1, amount: 0 }] }), "CLP")).toEqual({
      ok: false,
      code: "bundle_tier_invalid",
    });
    expect(validateBundleGroup(group({ tiers: [{ units: 1, amount: 10 }, { units: 1, amount: 20 }] }), "CLP").ok).toBe(
      false,
    );
    expect(validateBundleGroup(group({ tiers: [{ units: 51, amount: 10 }] }), "CLP").ok).toBe(false);
    expect(validateBundleGroup(group({ role: "program", addonAmount: 10 }), "CLP")).toEqual({
      ok: false,
      code: "bundle_group_addon_invalid",
    });
    expect(validateBundleGroup(group({ addonAmount: -5 }), "CLP").ok).toBe(false);
    const program = validateBundleGroup(
      group({ role: "program", unit: "section", addonAmount: null, reviewWithOtherPrograms: true }),
      "CLP",
    );
    expect(program.ok && program.group.reviewWithOtherPrograms).toBe(true);
    expect(validateBundleGroup(group({ description: "  ", addonAmount: null }), "CLP").ok).toBe(true);
  });

  it("accepts one-level inclusions and rejects cycles", () => {
    const plan = bundlePlanFixture();
    expect(validateBundleInclusions(plan, "missing", [])).toEqual({ ok: false, code: "bundle_cohort_mix" });
    expect(validateBundleInclusions(plan, "w1", ["elsewhere"])).toEqual({ ok: false, code: "bundle_cohort_mix" });
    expect(validateBundleInclusions(plan, "w1", [])).toEqual({ ok: true, includedIds: [] });
    expect(validateBundleInclusions(plan, "f1", ["w1", "w1"])).toEqual({ ok: true, includedIds: ["w1"] });
    expect(validateBundleInclusions(plan, "w1", ["w1"])).toEqual({ ok: false, code: "bundle_inclusion_cycle" });
    expect(validateBundleInclusions(plan, "f1", ["t1"])).toEqual({ ok: false, code: "bundle_inclusion_cycle" });
    expect(validateBundleInclusions(plan, "w4", ["w1"])).toEqual({ ok: false, code: "bundle_inclusion_cycle" });
    const nested = bundlePlanFixture({
      sections: [bundleSection("a", { includedSectionIds: ["b"] }), bundleSection("b"), bundleSection("c")],
    });
    expect(validateBundleInclusions(nested, "c", ["a"])).toEqual({ ok: false, code: "bundle_inclusion_cycle" });
  });
});
