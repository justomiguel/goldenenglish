import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { bundleAcceptFailureCode } from "@/lib/register/bundleAcceptFailureCode";
import { localizeRegistrationAcceptError } from "@/lib/register/localizeRegistrationAcceptError";
import type { Dictionary } from "@/types/i18n";

// REGRESSION CHECK: an account failure must not tell staff that the payment is recorded.

const dict = en as unknown as Dictionary;
const code = (legacy: string) => bundleAcceptFailureCode(dict, localizeRegistrationAcceptError(dict, legacy));

describe("bundleAcceptFailureCode", () => {
  it("maps each known cause to its own code", () => {
    expect(code("already_processed")).toBe("bundle_registration_closed");
    expect(code("birth_date_required")).toBe("bundle_birth_date_required");
    expect(code("minor_requires_tutor_dni")).toBe("bundle_tutor_document_invalid");
    expect(code("tutor_dni_same_as_student")).toBe("bundle_tutor_document_invalid");
    expect(bundleAcceptFailureCode(dict, dict.register.documentInUse)).toBe("bundle_document_in_use");
    expect(code("auth_failed")).toBe("bundle_account_failed");
  });
});
