import { describe, expect, it } from "vitest";
import { bundleRowFixture as row } from "@/__tests__/helpers/bundleRowFixture";
import {
  bundleMonthHint,
  bundleMonthStatusLabel,
  bundleSectionNote,
} from "@/lib/billing/bundleMonthStatusLabels";

// REGRESSION CHECK: included and needs-review must use shared copy when labels exist.

const labels = { included: "Included", pricePending: "Price pending confirmation" };
const full = { ...labels, includedHint: "No charge", pricePendingHint: "Wait", includedSection: "Part of another" };

describe("bundleMonthStatusLabel", () => {
  it("returns the shared sentence for included and needs-review", () => {
    expect(bundleMonthStatusLabel("included", labels)).toBe("Included");
    expect(bundleMonthStatusLabel("needs-review", labels)).toBe("Price pending confirmation");
  });

  it("returns null when labels are missing or the status is not a bundle state", () => {
    expect(bundleMonthStatusLabel("included")).toBeNull();
    expect(bundleMonthStatusLabel("due", labels)).toBeNull();
  });
});

describe("bundleMonthHint", () => {
  it("explains the state and falls back to the short label", () => {
    expect(bundleMonthHint("included", full)).toBe("No charge");
    expect(bundleMonthHint("needs-review", full)).toBe("Wait");
    expect(bundleMonthHint("included", labels)).toBe("Included");
    expect(bundleMonthHint("needs-review", labels)).toBe("Price pending confirmation");
    expect(bundleMonthHint("due", full)).toBeNull();
    expect(bundleMonthHint("included")).toBeNull();
  });
});

describe("bundleSectionNote", () => {
  it("names a section that is fully included", () => {
    const inc = row("a", [[1, "included"]]);
    expect(bundleSectionNote(inc, full)).toBe("Part of another");
    expect(bundleSectionNote(inc, labels)).toBe("Included");
    expect(bundleSectionNote(inc)).toBeNull();
  });

  it("warns when a month waits for a price", () => {
    expect(bundleSectionNote(row("a", [[1, "priced"], [2, "needs_review"]]), full)).toBe(labels.pricePending);
  });

  it("stays empty for priced sections", () => {
    expect(bundleSectionNote(row("a", [[1, "priced"]]), full)).toBeNull();
  });
});
