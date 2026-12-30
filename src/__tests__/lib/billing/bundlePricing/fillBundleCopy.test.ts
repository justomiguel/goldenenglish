// REGRESSION CHECK: setup copy uses `{name}` placeholders.
import { describe, expect, it } from "vitest";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";

describe("fillBundleCopy", () => {
  it("replaces named placeholders", () => {
    expect(fillBundleCopy("Price group: {name}", { name: "Talleres" })).toBe("Price group: Talleres");
    expect(fillBundleCopy("{from}–{to} of {total}", { from: "1", to: "25", total: "40" })).toBe(
      "1–25 of 40",
    );
  });
});
