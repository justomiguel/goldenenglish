import { describe, expect, it } from "vitest";
import { pulsarTenantFormErrorText } from "@/lib/pulsar/pulsarTenantFormError";

const errors = {
  invalid_slug: "Enter a valid lowercase slug (do not use pulsar).",
  operator_admin_failed:
    "The operator admin account was not created. Check the server log and try again. Code: operator_admin_failed",
  pulsar_db_unreachable:
    "CentroListo could not open the control database. Try again. If it still fails, send the code pulsar_db_unreachable.",
};

describe("pulsarTenantFormErrorText", () => {
  it("shows the validation sentence for invalid_slug", () => {
    expect(pulsarTenantFormErrorText("invalid_slug", errors)).toBe(errors.invalid_slug);
  });

  it("shows the operator admin sentence and keeps the code in the text", () => {
    const text = pulsarTenantFormErrorText("operator_admin_failed", errors);
    expect(text).toContain("operator admin");
    expect(text).toContain("operator_admin_failed");
  });

  it("shows the Pulsar database sentence and keeps the code in the text", () => {
    const text = pulsarTenantFormErrorText("pulsar_db_unreachable", errors);
    expect(text).toContain("control database");
    expect(text).toContain("pulsar_db_unreachable");
    expect(text).not.toBe(errors.operator_admin_failed);
  });

  it("shows an unknown code as itself", () => {
    expect(pulsarTenantFormErrorText("mystery_code", errors)).toBe("mystery_code");
  });
});
