import { describe, expect, it } from "vitest";
import { replacedBundleSectionIds } from "@/lib/register/replacedBundleSectionIds";

// REGRESSION CHECK: assigning one section keeps the rest of a bundle set.

describe("replacedBundleSectionIds", () => {
  it("replaces the preferred section and keeps the others", () => {
    expect(replacedBundleSectionIds("w1", ["w2"], "w3")).toEqual(["w3", "w2"]);
  });

  it("keeps the full set when the assigned section is already extra", () => {
    expect(replacedBundleSectionIds("w1", ["w2"], "w2")).toEqual(["w2", "w1"]);
  });
});
