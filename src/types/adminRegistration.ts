import type { RegistrationIntakeState } from "@/lib/register/registrationIntake";
import type { RegistrationBundleSummary } from "@/lib/register/registrationBundleSummary";

export type AdminRegistrationTrialSeatStatus = "booked" | "attended" | "absent" | "released";

export interface AdminRegistrationTrialSeat {
  id: string;
  sectionId: string;
  scheduledOn: string;
  startTime: string;
  endTime: string;
  status: AdminRegistrationTrialSeatStatus;
}

export interface AdminRegistrationRow {
  id: string;
  first_name: string;
  last_name: string;
  dni: string;
  email: string;
  phone: string | null;
  birth_date: string | null;
  level_interest: string | null;
  status: string;
  created_at: string | null;
  tutor_name: string | null;
  tutor_dni: string | null;
  tutor_email: string | null;
  tutor_phone: string | null;
  tutor_relationship: string | null;
  preferred_section_id: string | null;
  additionalSectionIds: string[];
  existingStudentId: string | null;
  /** Follow-up stamp; null while the lead is still new. */
  contacted_at: string | null;
  contacted_by: string | null;
  sourceSectionLinkId: string | null;
  intent?: "reserve" | "trial" | "drop_in";
  trialSeats?: AdminRegistrationTrialSeat[];
  trialConvertToken?: string | null;
  trialConvertExpiresAt?: string | null;
  trialRefundDueAmount?: number;
  tenantExtras?: unknown;
  intakeState?: RegistrationIntakeState;
  snapshotTotal?: number;
  snapshotCurrency?: string;
  feeSnapshot?: unknown;
  feeCaptured?: boolean;
  enrollmentFeePaidMethod?: string | null;
  acceptedStudentId?: string | null;
  preferredSectionCohortId?: string | null;
  enrollmentFeeReceiptPath?: string | null;
  enrollmentFeeFamilyClaim?: "cash" | null;
  enrollmentFeeMailSentAt?: string | null;
  proposedSectionId?: string | null;
  /** Active section cohorts for an enrolled student. */
  activeSectionCohortIds?: string[];
  /** Active section names inside the selected cohort. */
  activeSectionNames?: string[];
  /** Live: a requested section no longer has an open seat. */
  requestedSectionFull?: boolean;
  /** Live or snapshot: requested sections charge a matrícula. */
  chargesEnrollmentFee?: boolean;
  /** Combined-price quote for a bundle lead. Absent on a legacy row. */
  bundleSummary?: RegistrationBundleSummary | null;
  /** Public form tick; null for admin-created leads. */
  privacy_accepted_at?: string | null;
  privacy_policy_version?: string | null;
}
