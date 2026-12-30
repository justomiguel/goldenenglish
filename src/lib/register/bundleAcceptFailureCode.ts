import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { localizeRegistrationAcceptError } from "@/lib/register/localizeRegistrationAcceptError";
import type { Dictionary } from "@/types/i18n";

/** Gives a stable code to an accept failure that happened before the capture step. */
export function bundleAcceptFailureCode(dict: Dictionary, message: string): BundleErrorCode {
  const is = (code: string) => message === localizeRegistrationAcceptError(dict, code);
  if (is("already_processed")) return "bundle_registration_closed";
  if (is("birth_date_required")) return "bundle_birth_date_required";
  if (message === dict.register.documentInUse) return "bundle_document_in_use";
  if (is("minor_requires_tutor_dni") || is("tutor_dni_same_as_student") || is("tutor_dni_in_use_by_student")) {
    return "bundle_tutor_document_invalid";
  }
  return "bundle_account_failed";
}
