import { parseSectionScheduleSlots } from "@/lib/academics/sectionScheduleSlots";
import type { BundleQuoteDraft } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type {
  BundleChargeState,
  BundleLine,
  BundleMonthCharge,
  BundlePriceGroup,
  BundleQuote,
  BundleReviewReason,
  BundleSection,
  BundleSnapshotMarker,
  BundleTier,
} from "@/types/bundlePricing";

export type BundleRow = Record<string, unknown>;

export const BUNDLE_QUOTE_COLUMNS =
  "registration_id, cohort_id, kind, status, section_ids, year, month, currency, monthly_total, amount_due, lines, reasons, notes, discount_requested, agreed_total, agreed_by, student_id, captured_at, class_date";
export const BUNDLE_CHARGE_COLUMNS = "student_id, section_id, year, month, amount, state, currency";
export const BUNDLE_GROUP_COLUMNS =
  "id, name, description, role, count_unit, tiers, addon_amount, review_with_other_programs";

const text = (v: unknown) => (v == null ? null : String(v));
const num = (v: unknown) => (v == null ? null : Number(v));
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): BundleRow => (v && typeof v === "object" ? (v as BundleRow) : {});

function state(v: unknown): BundleChargeState {
  return v === "priced" || v === "included" ? v : "needs_review";
}

export function parseBundleLines(raw: unknown): BundleLine[] {
  return list(raw).flatMap((item) => {
    const row = obj(item);
    if (!row.sectionId) return [];
    return [
      {
        sectionId: String(row.sectionId),
        sectionName: String(row.sectionName ?? ""),
        amount: Number(row.amount) || 0,
        state: state(row.state),
      },
    ];
  });
}

export function parseBundleTiers(raw: unknown): BundleTier[] {
  return list(raw).flatMap((item) => {
    const units = Number(obj(item).units);
    const amount = Number(obj(item).amount);
    return Number.isInteger(units) && units > 0 && amount >= 0 ? [{ units, amount }] : [];
  });
}

/** Reads the marker that the database stamps on `registrations.fee_snapshot`. */
export function readBundleMarker(snapshot: unknown): BundleSnapshotMarker | null {
  const raw = obj(snapshot).bundle;
  if (!raw || typeof raw !== "object") return null;
  const row = obj(raw);
  return {
    kind: row.kind === "drop_in" ? "drop_in" : "bundle",
    status: row.status === "priced" || row.status === "needs_review" ? row.status : "unquoted",
    year: Number(row.year) || 0,
    month: Number(row.month) || 0,
    lines: parseBundleLines(row.lines),
    classDate: text(row.classDate),
  };
}

/** Builds the same snapshot that `bundle_quote_snapshot` writes. */
export function buildBundleSnapshot(quote: BundleQuoteDraft, nowIso: string) {
  return {
    kind: "join_package" as const,
    mode: "per_section" as const,
    currency: quote.currency,
    total: quote.amountDue,
    capturedAt: nowIso,
    lines: [],
    enrollment: { lines: [] },
    trialCreditApplied: 0,
    tuition: quote.lines
      .filter((l) => l.amount > 0)
      .map((l) => ({
        sectionId: l.sectionId,
        sectionName: l.sectionName,
        year: quote.year,
        month: quote.month,
        amount: l.amount,
      })),
    bundle: {
      kind: quote.kind,
      status: quote.status,
      year: quote.year,
      month: quote.month,
      lines: quote.lines,
      classDate: quote.classDate,
    } satisfies BundleSnapshotMarker,
  };
}

export function mapBundleGroup(row: BundleRow): BundlePriceGroup {
  return {
    id: String(row.id),
    name: String(row.name),
    description: text(row.description),
    role: row.role === "program" ? "program" : "addon",
    unit: row.count_unit === "section" ? "section" : "weekly_slot",
    tiers: parseBundleTiers(row.tiers),
    addonAmount: num(row.addon_amount),
    reviewWithOtherPrograms: row.review_with_other_programs === true,
  };
}

export function mapBundleSection(
  row: BundleRow,
  link: BundleRow | undefined,
  includedSectionIds: string[],
  ownMonthlyFee: number,
): BundleSection {
  return {
    id: String(row.id),
    name: String(row.name),
    slots: parseSectionScheduleSlots(row.schedule_slots),
    startsOn: String(row.starts_on).slice(0, 10),
    endsOn: String(row.ends_on).slice(0, 10),
    groupId: text(link?.group_id),
    includedSectionIds,
    ownMonthlyFee,
    dropInEnabled: link?.drop_in_enabled === true,
    archived: row.archived_at != null,
  };
}

export function mapBundleQuote(row: BundleRow): BundleQuote {
  return {
    registrationId: String(row.registration_id),
    cohortId: String(row.cohort_id),
    kind: row.kind === "drop_in" ? "drop_in" : "bundle",
    status: row.status === "priced" ? "priced" : "needs_review",
    sectionIds: list(row.section_ids).map(String),
    year: Number(row.year),
    month: Number(row.month),
    currency: String(row.currency),
    monthlyTotal: Number(row.monthly_total),
    amountDue: Number(row.amount_due),
    lines: parseBundleLines(row.lines),
    reasons: list(row.reasons).map(String) as BundleReviewReason[],
    notes: text(row.notes),
    discountRequested: row.discount_requested === true,
    agreedTotal: num(row.agreed_total),
    agreedBy: text(row.agreed_by),
    studentId: text(row.student_id),
    capturedAt: text(row.captured_at),
    classDate: text(row.class_date),
  };
}

export function bundleQuoteToRow(q: BundleQuoteDraft, agreedBy: string | null = null) {
  return {
    cohort_id: q.cohortId,
    kind: q.kind,
    status: q.status,
    section_ids: q.sectionIds,
    year: q.year,
    month: q.month,
    currency: q.currency,
    monthly_total: q.monthlyTotal,
    amount_due: q.amountDue,
    lines: q.lines,
    reasons: q.reasons,
    notes: q.notes,
    discount_requested: q.discountRequested,
    agreed_total: q.agreedTotal,
    agreed_by: q.agreedTotal == null ? null : agreedBy,
    class_date: q.classDate,
  };
}

export function mapBundleCharge(row: BundleRow): BundleMonthCharge {
  return {
    studentId: String(row.student_id),
    sectionId: String(row.section_id),
    year: Number(row.year),
    month: Number(row.month),
    amount: Number(row.amount),
    state: state(row.state),
    currency: String(row.currency),
  };
}

export function bundleChargeToRow(c: BundleMonthCharge) {
  return {
    section_id: c.sectionId,
    year: c.year,
    month: c.month,
    amount: c.amount,
    state: c.state,
    currency: c.currency,
  };
}
