import { describe, expect, it } from "vitest";
import {
  BUNDLE_ERROR_CODES,
  bundleErrorFromMessage,
  isBundleErrorCode,
} from "@/lib/billing/bundlePricing/bundleErrorCode";

// REGRESSION CHECK: a database message must map to a known code or the given fallback.

describe("bundleErrorCode", () => {
  it("lists unique stable codes", () => {
    expect(BUNDLE_ERROR_CODES.length).toBeGreaterThan(10);
    expect(new Set(BUNDLE_ERROR_CODES).size).toBe(BUNDLE_ERROR_CODES.length);
    expect(BUNDLE_ERROR_CODES).toContain("bundle_quote_unavailable");
  });

  it("accepts only known string codes", () => {
    expect(isBundleErrorCode("bundle_cohort_mix")).toBe(true);
    expect(isBundleErrorCode("drop_in_full")).toBe(true);
    expect(isBundleErrorCode("weird")).toBe(false);
    expect(isBundleErrorCode(3)).toBe(false);
    expect(isBundleErrorCode(null)).toBe(false);
  });

  it("reads the first known code from a database message", () => {
    expect(bundleErrorFromMessage("ERROR: bundle_cohort_mix extra", "bundle_save_failed")).toBe("bundle_cohort_mix");
    expect(bundleErrorFromMessage("drop_in_full", "bundle_save_failed")).toBe("drop_in_full");
    expect(bundleErrorFromMessage("bundle_not_a_real_code", "bundle_save_failed")).toBe("bundle_save_failed");
    expect(bundleErrorFromMessage(undefined, "bundle_quote_unavailable")).toBe("bundle_quote_unavailable");
    expect(bundleErrorFromMessage("no code here", "bundle_capture_failed")).toBe("bundle_capture_failed");
  });
});
