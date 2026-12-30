/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import {
  bundleLeadCharges,
  bundleSummaryFromSnapshot,
  registrationIsBundleLead,
  registrationIsDropIn,
} from "@/lib/register/registrationBundleSummary";

// REGRESSION CHECK: A drop-in marker must not look like a bundle enrollment lead.

const snapshot = {
  total: 0,
  bundle: {
    kind: "bundle",
    status: "needs_review",
    year: 2027,
    month: 1,
    lines: [{ sectionId: "s1", sectionName: "Taller", amount: 0, state: "needs_review" }],
    classDate: null,
  },
};

describe("registrationBundleSummary", () => {
  it("reads a bundle marker from the fee snapshot", () => {
    const summary = bundleSummaryFromSnapshot(snapshot, "CLP");
    expect(summary?.status).toBe("needs_review");
    expect(summary?.sectionIds).toEqual(["s1"]);
    expect(bundleLeadCharges(summary)).toBe(true);
  });

  it("ignores a drop-in marker and a snapshot without a marker", () => {
    expect(bundleSummaryFromSnapshot({ bundle: { kind: "drop_in", status: "priced", lines: [] } })).toBeNull();
    expect(bundleSummaryFromSnapshot({ total: 80 })).toBeNull();
    expect(registrationIsDropIn("drop_in")).toBe(true);
    expect(registrationIsDropIn(null)).toBe(false);
  });

  it("treats a bundle summary or snapshot as a bundle lead", () => {
    expect(registrationIsBundleLead({ feeSnapshot: snapshot })).toBe(true);
    expect(registrationIsBundleLead({ intent: "drop_in", feeSnapshot: snapshot })).toBe(false);
    expect(registrationIsBundleLead({ intent: "reserve" })).toBe(false);
  });
});
