// REGRESSION CHECK: Changing price evaluation may affect every quote because the browser and the server share it.
import { describe, expect, it } from "vitest";
import { evaluateBundlePrice } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import { bundlePlanFixture, bundleSection } from "@/__tests__/helpers/bundlePlanFixture";

const plan = bundlePlanFixture();
const quote = (sectionIds: string[], discountRequested = false) =>
  evaluateBundlePrice({ plan, sectionIds, discountRequested });

describe("evaluateBundlePrice", () => {
  it.each([
    [["w1"], 30000],
    [["w1", "w2"], 48000],
    [["w1", "w2", "w3"], 67000],
    [["w1", "w2", "w3", "w4"], 80000],
    [["f1"], 65000],
    [["f1", "f2"], 97500],
    [["m1"], 48000],
    [["t1"], 55000],
    [["f1", "w1"], 80000],
    [["f1", "f2", "w1", "w2"], 127500],
    [["m1", "w1"], 63000],
    [["t1", "w1"], 70000],
  ])("prices %j at %i", (ids, total) => {
    const result = quote(ids);
    expect(result.status).toBe("priced");
    expect(result.total).toBe(total);
    expect(result.lines.reduce((sum, line) => sum + line.amount, 0)).toBe(total);
  });

  it("gives the rounding remainder to the first section", () => {
    expect(quote(["w3", "w1", "w2"]).lines.map((l) => [l.sectionId, l.amount])).toEqual([
      ["w1", 22334],
      ["w2", 22333],
      ["w3", 22333],
    ]);
  });

  it("counts weekly slots", () => {
    const two = bundleSection("x", {
      slots: [
        { dayOfWeek: 1, startTime: "10:00", endTime: "11:00" },
        { dayOfWeek: 2, startTime: "10:00", endTime: "11:00" },
      ],
    });
    const none = bundleSection("y", { slots: [] });
    const p = bundlePlanFixture({ sections: [two, none] });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["x"] }).total).toBe(48000);
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["x", "y"] }).total).toBe(67000);
  });

  it("adds included sections at zero and does not count them", () => {
    const result = quote(["t1", "w4"]);
    expect(result.total).toBe(55000);
    expect(result.lines).toContainEqual({
      sectionId: "w4",
      sectionName: "W4",
      amount: 0,
      state: "included",
    });
    expect(quote(["t1"]).lines).toHaveLength(2);
  });

  it("reports the applied rules", () => {
    expect(quote(["f1", "w1"]).rules.map((r) => [r.groupId, r.kind, r.units, r.amount])).toEqual([
      ["workshops", "addon", 1, 15000],
      ["formative", "tier", 1, 65000],
    ]);
  });

  it("allows more addons than tiers when a program is present", () => {
    expect(quote(["f1", "w1", "w2", "w3", "w4", "w5"]).total).toBe(140000);
  });

  it.each([
    [["w1", "w2", "w3", "w4", "w5"], "tier_missing"],
    [["f1", "f2", "f3"], "tier_missing"],
    [["f1", "m1"], "program_mix"],
    [["m1", "t1"], "program_mix"],
  ])("sends %j to review with %s", (ids, reason) => {
    const result = quote(ids);
    expect(result.status).toBe("needs_review");
    expect(result.reasons).toContain(reason);
    expect(result.total).toBe(0);
    expect(result.lines.every((l) => l.state !== "priced" && l.amount === 0)).toBe(true);
  });

  it("reviews two units of a group that needs review with others", () => {
    const p = bundlePlanFixture({
      sections: [...plan.sections, bundleSection("m2", { groupId: "mini" })],
    });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["m1", "m2"] }).reasons).toContain(
      "program_mix",
    );
  });

  it("reviews any mix of two program groups", () => {
    const p = bundlePlanFixture({
      groups: plan.groups.map((g) => ({ ...g, reviewWithOtherPrograms: false })),
    });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["f1", "m1"] }).reasons).toEqual([
      "program_mix",
    ]);
  });

  it("reviews a discount request only when the plan allows it", () => {
    expect(quote(["w1"], true).reasons).toEqual(["discount_requested"]);
    const closed = bundlePlanFixture({ allowDiscountRequest: false });
    expect(
      evaluateBundlePrice({ plan: closed, sectionIds: ["w1"], discountRequested: true }).status,
    ).toBe("priced");
  });

  it("adds the own fee of a section without a group and ignores unknown ids", () => {
    const p = bundlePlanFixture({
      sections: [...plan.sections, bundleSection("z", { groupId: null, ownMonthlyFee: 1000 })],
    });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["w1", "z", "nope", "w1"] }).total).toBe(
      31000,
    );
  });

  it("sends a section without a group or a fee to review", () => {
    const p = bundlePlanFixture({ sections: [bundleSection("z", { groupId: null })] });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["z"] }).reasons).toEqual(["price_missing"]);
  });

  it("uses the tier of an addon group without an addon amount", () => {
    const p = bundlePlanFixture({
      groups: plan.groups.map((g) => ({ ...g, addonAmount: null })),
    });
    expect(evaluateBundlePrice({ plan: p, sectionIds: ["f1", "w1"] }).total).toBe(95000);
  });
});
