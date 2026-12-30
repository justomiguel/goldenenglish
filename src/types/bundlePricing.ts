import type { SectionScheduleSlot } from "@/types/academics";

export type BundleGroupRole = "program" | "addon";
export type BundleCountUnit = "weekly_slot" | "section";
export type BundleReviewReason = "tier_missing" | "price_missing" | "program_mix" | "discount_requested";
export type BundleChargeState = "priced" | "included" | "needs_review";
export type BundleYearMonth = { year: number; month: number };

export type BundleTier = { units: number; amount: number };

export type BundlePriceGroup = {
  id: string;
  name: string;
  description: string | null;
  role: BundleGroupRole;
  unit: BundleCountUnit;
  tiers: BundleTier[];
  /** Amount per unit when the student also has one program. Addon groups only. */
  addonAmount: number | null;
  reviewWithOtherPrograms: boolean;
};

export type BundleSection = {
  id: string;
  name: string;
  slots: SectionScheduleSlot[];
  startsOn: string;
  endsOn: string;
  groupId: string | null;
  includedSectionIds: string[];
  /** Own monthly fee. Used only when the section has no group. */
  ownMonthlyFee: number;
  dropInEnabled: boolean;
  archived: boolean;
};

export type BundlePlan = {
  id: string;
  cohortId: string;
  currency: string;
  isActive: boolean;
  dropInAmount: number | null;
  allowDiscountRequest: boolean;
  groups: BundlePriceGroup[];
  sections: BundleSection[];
};

export type BundleLine = {
  sectionId: string;
  sectionName: string;
  amount: number;
  state: BundleChargeState;
};

export type BundleAppliedRule = {
  groupId: string;
  groupName: string;
  description: string | null;
  units: number;
  kind: "tier" | "addon";
  amount: number;
};

export type BundleEvaluation = {
  status: "priced" | "needs_review";
  currency: string;
  total: number;
  lines: BundleLine[];
  rules: BundleAppliedRule[];
  reasons: BundleReviewReason[];
};

export type BundleAgreement = { sectionKey: string; total: number };

export type BundleMonthCharge = BundleYearMonth & {
  studentId: string;
  sectionId: string;
  amount: number;
  state: BundleChargeState;
  currency: string;
};

export type BundleQuoteKind = "bundle" | "drop_in";
export type BundleQuoteStatus = "priced" | "needs_review" | "unquoted";

/** Public copy inside `registrations.fee_snapshot.bundle`. It holds no notes. */
export type BundleSnapshotMarker = {
  kind: BundleQuoteKind;
  status: BundleQuoteStatus;
  year: number;
  month: number;
  lines: BundleLine[];
  classDate: string | null;
};

export type BundleQuote = {
  registrationId: string;
  cohortId: string;
  kind: BundleQuoteKind;
  status: "priced" | "needs_review";
  sectionIds: string[];
  year: number;
  month: number;
  currency: string;
  monthlyTotal: number;
  amountDue: number;
  lines: BundleLine[];
  reasons: BundleReviewReason[];
  notes: string | null;
  discountRequested: boolean;
  agreedTotal: number | null;
  agreedBy: string | null;
  studentId: string | null;
  capturedAt: string | null;
  classDate: string | null;
};

export type DropInStatus = "pending_payment" | "paid" | "attended" | "absent" | "cancelled";

export type DropInBooking = {
  id: string;
  registrationId: string;
  sectionId: string;
  sectionName: string;
  classDate: string;
  amount: number;
  currency: string;
  status: DropInStatus;
  personName: string;
};
