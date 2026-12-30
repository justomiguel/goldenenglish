// REGRESSION CHECK: Changing money rounding may affect split lines because they must add up to the total.
import { describe, expect, it } from "vitest";
import {
  bundleMinorUnit,
  roundBundleAmount,
  splitBundleAmount,
  sumBundleAmounts,
} from "@/lib/billing/bundlePricing/bundleMoney";

describe("bundleMoney", () => {
  it("knows the minor unit", () => {
    expect(bundleMinorUnit("CLP")).toBe(1);
    expect(bundleMinorUnit("USD")).toBe(0.01);
    expect(bundleMinorUnit("??")).toBe(0.01);
  });

  it("splits by weight and keeps the total", () => {
    expect(splitBundleAmount(100, [1, 1, 1], "CLP")).toEqual([34, 33, 33]);
    expect(splitBundleAmount(10, [1, 1, 1], "USD")).toEqual([3.34, 3.33, 3.33]);
    expect(splitBundleAmount(5, [0, 1, 1, 1], "CLP")).toEqual([0, 2, 2, 1]);
    expect(splitBundleAmount(90, [2, 1], "CLP")).toEqual([60, 30]);
    expect(splitBundleAmount(10, [0, 0], "CLP")).toEqual([5, 5]);
    expect(splitBundleAmount(10, [], "CLP")).toEqual([]);
  });

  it("rounds and sums without float noise", () => {
    expect(roundBundleAmount(10.6, "CLP")).toBe(11);
    expect(sumBundleAmounts([0.1, 0.2], "USD")).toBe(0.3);
  });
});
