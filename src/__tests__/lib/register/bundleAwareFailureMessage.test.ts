import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { bundleAwareFailureMessage } from "@/lib/register/bundleAwareFailureMessage";

// REGRESSION CHECK: shared registration panels explain bundle codes with their own sentence.

const errors = en.bundlePricing.errors;
const message = (code: string) => bundleAwareFailureMessage(code, { not_found: "Missing." }, "Unknown {{code}}", errors);

describe("bundleAwareFailureMessage", () => {
  it("uses the bundle sentence for bundle codes", () => {
    expect(message("bundle_request_invalid")).toContain(errors.codes.bundle_request_invalid);
    expect(message("bundle_not_available")).toContain(errors.codes.bundle_not_available);
  });

  it("keeps the legacy sentence and shows an unknown code", () => {
    expect(message("not_found")).toContain("Missing.");
    expect(message("mystery_code")).toContain("mystery_code");
  });
});
