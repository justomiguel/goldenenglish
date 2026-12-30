export const BUNDLE_ERROR_CODES = [
  "bundle_not_available",
  "bundle_cohort_mix",
  "bundle_no_sections",
  "bundle_section_unavailable",
  "bundle_schedule_overlap",
  "bundle_no_month_left",
  "bundle_notes_required",
  "bundle_notes_too_long",
  "bundle_duplicate_request",
  "bundle_save_failed",
  "bundle_quote_unavailable",
  "bundle_quote_changed",
  "bundle_review_pending",
  "bundle_already_paid",
  "bundle_payment_required",
  "bundle_section_full",
  "bundle_capture_failed",
  "bundle_quote_missing",
  "bundle_amount_invalid",
  "drop_in_unavailable",
  "drop_in_full",
  "drop_in_date_invalid",
  "drop_in_duplicate",
  "drop_in_status_invalid",
  "bundle_group_name_required",
  "bundle_tier_invalid",
  "bundle_group_addon_invalid",
  "bundle_group_not_found",
  "bundle_inclusion_cycle",
  "bundle_annual_blocked",
  "bundle_included",
  "bundle_month_review_pending",
  "bundle_agreement_stale",
  "bundle_charges_not_updated",
  "bundle_forbidden",
  "bundle_request_invalid",
  "bundle_no_family_email",
  "bundle_mail_failed",
  "bundle_registration_closed",
  "bundle_birth_date_required",
  "bundle_document_in_use",
  "bundle_tutor_document_invalid",
  "bundle_account_failed",
] as const;

export type BundleErrorCode = (typeof BUNDLE_ERROR_CODES)[number];

export type BundleFailure = { ok: false; code: BundleErrorCode };

const KNOWN = new Set<string>(BUNDLE_ERROR_CODES);

export function isBundleErrorCode(code: unknown): code is BundleErrorCode {
  return typeof code === "string" && KNOWN.has(code);
}

/** Finds a known code inside a database error message. */
export function bundleErrorFromMessage(message: string | undefined, fallback: BundleErrorCode) {
  const match = message?.match(/(?:bundle|drop_in)_[a-z_]+/g)?.find(isBundleErrorCode);
  return isBundleErrorCode(match) ? match : fallback;
}
