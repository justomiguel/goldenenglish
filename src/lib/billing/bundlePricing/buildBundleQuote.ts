import { schedulesOverlap } from "@/lib/academics/detectScheduleOverlap";
import { priceBundleSet } from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { roundBundleAmount, splitBundleAmount, sumBundleAmounts } from "@/lib/billing/bundlePricing/bundleMoney";
import { bundleSectionActiveIn, pickBundleMonth } from "@/lib/billing/bundlePricing/bundleMonths";
import type {
  BundleAgreement,
  BundleLine,
  BundlePlan,
  BundleQuote,
  BundleYearMonth,
} from "@/types/bundlePricing";

export const BUNDLE_NOTES_MAX = 500;

export type BundleQuoteDraft = Omit<
  BundleQuote,
  "registrationId" | "agreedBy" | "studentId" | "capturedAt"
>;

export type BundleExistingStudent = {
  sectionIds: string[];
  agreements: BundleAgreement[];
  paid: (BundleYearMonth & { amount: number })[];
};

export type BundleQuoteInput = {
  plan: BundlePlan;
  sectionIds: string[];
  today: string;
  discountRequested?: boolean;
  notes?: string | null;
  existing?: BundleExistingStudent | null;
  agreement?: BundleAgreement | null;
};

export function findBundleOverlap(plan: BundlePlan, sectionIds: string[]): [string, string] | null {
  const chosen = new Set(sectionIds);
  const sections = plan.sections.filter((s) => chosen.has(s.id));
  for (let i = 0; i < sections.length; i += 1) {
    for (let j = i + 1; j < sections.length; j += 1) {
      const [a, b] = [sections[i], sections[j]];
      if (a.includedSectionIds.includes(b.id) || b.includedSectionIds.includes(a.id)) continue;
      if (a.endsOn < b.startsOn || b.endsOn < a.startsOn) continue;
      if (schedulesOverlap(a.slots, b.slots)) return [a.id, b.id];
    }
  }
  return null;
}

export function checkBundleNotes(
  raw: string | null | undefined,
  required: boolean,
): { ok: true; notes: string | null } | BundleFailure {
  const notes = raw?.trim() || null;
  if (required && !notes) return { ok: false, code: "bundle_notes_required" };
  if (notes && notes.length > BUNDLE_NOTES_MAX) return { ok: false, code: "bundle_notes_too_long" };
  return { ok: true, notes };
}

/** Hides the sections that the student already has. The new lines carry the difference. */
function dueLines(lines: BundleLine[], due: number, existingIds: Set<string>, currency: string) {
  const fresh = lines.filter((l) => !existingIds.has(l.sectionId));
  const visible = fresh.length > 0 ? fresh : lines;
  const targets = visible.filter((l) => l.state === "priced");
  const shares = splitBundleAmount(due, targets.map((l) => l.amount), currency);
  const byId = new Map(targets.map((l, i) => [l.sectionId, shares[i]]));
  return visible.map((l) => ({ ...l, amount: byId.get(l.sectionId) ?? 0 }));
}

export function buildBundleQuote(
  input: BundleQuoteInput,
): { ok: true; quote: BundleQuoteDraft } | BundleFailure {
  const { plan } = input;
  if (!plan.isActive) return { ok: false, code: "bundle_not_available" };
  const requested = [...new Set(input.sectionIds)];
  if (requested.length === 0) return { ok: false, code: "bundle_no_sections" };
  const byId = new Map(plan.sections.map((s) => [s.id, s]));
  if (requested.some((id) => !byId.has(id))) return { ok: false, code: "bundle_cohort_mix" };
  const sections = requested.map((id) => byId.get(id)!);
  if (sections.some((s) => s.archived)) return { ok: false, code: "bundle_section_unavailable" };

  const discountRequested = Boolean(input.discountRequested) && plan.allowDiscountRequest;
  const checked = checkBundleNotes(input.notes, discountRequested);
  if (!checked.ok) return checked;

  const month = pickBundleMonth(sections, input.today);
  if (!month) return { ok: false, code: "bundle_no_month_left" };

  const existingIds = new Set(
    (input.existing?.sectionIds ?? []).filter((id) => {
      const section = byId.get(id);
      return section ? bundleSectionActiveIn(section, month) : false;
    }),
  );
  const allIds = [...new Set([...existingIds, ...requested])];
  const agreements = [...(input.agreement ? [input.agreement] : []), ...(input.existing?.agreements ?? [])];
  const evaluation = priceBundleSet(plan, allIds, agreements, discountRequested);
  const sectionIds = evaluation.lines.map((l) => l.sectionId);
  if (findBundleOverlap(plan, sectionIds)) return { ok: false, code: "bundle_schedule_overlap" };

  const paid = sumBundleAmounts(
    (input.existing?.paid ?? [])
      .filter((p) => p.year === month.year && p.month === month.month)
      .map((p) => p.amount),
    plan.currency,
  );
  const amountDue = Math.max(0, roundBundleAmount(evaluation.total - paid, plan.currency));
  return {
    ok: true,
    quote: {
      cohortId: plan.cohortId,
      kind: "bundle",
      status: evaluation.status,
      sectionIds,
      ...month,
      currency: plan.currency,
      monthlyTotal: evaluation.total,
      amountDue,
      lines: paid > 0 || existingIds.size > 0 ? dueLines(evaluation.lines, amountDue, existingIds, plan.currency) : evaluation.lines,
      reasons: evaluation.reasons,
      notes: checked.notes,
      discountRequested,
      agreedTotal: evaluation.agreed ? evaluation.total : null,
      classDate: null,
    },
  };
}

type Comparable = Pick<BundleQuote, "status" | "year" | "month" | "amountDue" | "monthlyTotal" | "sectionIds">;

export function bundleQuoteChanged(a: Comparable, b: Comparable): boolean {
  return (
    a.status !== b.status ||
    a.year !== b.year ||
    a.month !== b.month ||
    a.amountDue !== b.amountDue ||
    a.monthlyTotal !== b.monthlyTotal ||
    [...a.sectionIds].sort().join() !== [...b.sectionIds].sort().join()
  );
}
