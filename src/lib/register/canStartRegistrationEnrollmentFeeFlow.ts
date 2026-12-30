import { requestedRegistrationSectionIds } from "@/lib/register/requestedRegistrationSectionIds";
import { registrationIsActionable } from "@/lib/register/registrationIsActionable";
import type { RegistrationIntakeState } from "@/lib/register/registrationIntake";
import {
  registrationIsBundleLead,
  registrationIsDropIn,
  type RegistrationBundleSummary,
} from "@/lib/register/registrationBundleSummary";

const BLOCKED_INTAKE: ReadonlySet<RegistrationIntakeState> = new Set([
  "receipt_pending",
  "needs_section",
  "section_full",
  "offer_pending",
]);

export function canStartRegistrationEnrollmentFeeFlow(row: {
  status: string;
  intent?: "reserve" | "trial" | "drop_in";
  preferred_section_id: string | null;
  additionalSectionIds?: string[] | null;
  requestedSectionFull?: boolean;
  feeCaptured?: boolean;
  chargesEnrollmentFee?: boolean;
  snapshotTotal?: number;
  intakeState?: RegistrationIntakeState;
  bundleSummary?: RegistrationBundleSummary | null;
  feeSnapshot?: unknown;
}): boolean {
  if (row.intent === "trial" || registrationIsDropIn(row.intent)) return false;
  if (registrationIsBundleLead(row)) return false;
  if (!registrationIsActionable(row.status)) return false;
  if (row.requestedSectionFull) return false;
  if (row.feeCaptured) return false;
  const hasFee = row.chargesEnrollmentFee === true || (row.snapshotTotal ?? 0) > 0;
  if (!hasFee) return false;
  const intake = row.intakeState ?? "none";
  if (requestedRegistrationSectionIds(row).length === 0) {
    return intake !== "section_full" && intake !== "offer_pending" && intake !== "receipt_pending";
  }
  return !BLOCKED_INTAKE.has(intake);
}
