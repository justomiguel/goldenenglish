// REGRESSION CHECK: Changing failure copy may affect claims because each message must keep its code.
import { describe, expect, it } from "vitest";
import {
  BUNDLE_ERROR_CODES,
  bundleErrorFromMessage,
  isBundleErrorCode,
} from "@/lib/billing/bundlePricing/bundleErrorCode";
import {
  bundleFailureMessage,
  type BundleErrorCopy,
} from "@/lib/billing/bundlePricing/bundleFailureMessage";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const copy: BundleErrorCopy = {
  codes: Object.fromEntries(BUNDLE_ERROR_CODES.map((c) => [c, `text-${c}`])) as BundleErrorCopy["codes"],
  unknown: "unknown-text",
  codeSuffix: "Code: {code}",
};

describe("bundleFailureMessage", () => {
  it.each(["bundle_notes_required", "bundle_cohort_mix"])("names %s with its code", (code) => {
    expect(bundleFailureMessage(code, copy)).toBe(`text-${code} Code: ${code}`);
  });

  it("shows the raw unknown code", () => {
    expect(bundleFailureMessage("weird", copy)).toBe("unknown-text Code: weird");
  });

  it("reads codes from database messages", () => {
    expect(bundleErrorFromMessage("ERROR: bundle_cohort_mix", "bundle_save_failed")).toBe(
      "bundle_cohort_mix",
    );
    expect(bundleErrorFromMessage(undefined, "bundle_save_failed")).toBe("bundle_save_failed");
    expect(isBundleErrorCode(3)).toBe(false);
  });

  it("has a distinct sentence for each code", () => {
    for (const dict of [en, es]) {
      const codes = dict.bundlePricing.errors.codes as Record<string, string>;
      const texts = BUNDLE_ERROR_CODES.map((c) => codes[c]);
      expect(texts.every(Boolean)).toBe(true);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});
