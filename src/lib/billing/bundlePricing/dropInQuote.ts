import { checkBundleNotes, type BundleQuoteDraft } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { addBundleDays, bundleMonthOf, bundleWeekday } from "@/lib/billing/bundlePricing/bundleMonths";
import type { BundlePlan, BundleSection, DropInStatus } from "@/types/bundlePricing";

const MAX_DATES = 120;

export function listDropInDates(section: BundleSection, today: string): string[] {
  if (section.slots.length === 0 || !bundleMonthOf(section.startsOn)) return [];
  const weekdays = new Set(section.slots.map((s) => s.dayOfWeek));
  const dates: string[] = [];
  let day = today > section.startsOn ? today : section.startsOn;
  while (day <= section.endsOn && dates.length < MAX_DATES) {
    if (weekdays.has(bundleWeekday(day))) dates.push(day);
    day = addBundleDays(day, 1);
  }
  return dates;
}

export function buildDropInQuote(input: {
  plan: BundlePlan;
  sectionId: string;
  classDate: string;
  today: string;
  notes?: string | null;
}): { ok: true; quote: BundleQuoteDraft } | BundleFailure {
  const { plan } = input;
  if (!plan.isActive) return { ok: false, code: "bundle_not_available" };
  const section = plan.sections.find((s) => s.id === input.sectionId);
  if (!section) return { ok: false, code: "bundle_cohort_mix" };
  const amount = plan.dropInAmount;
  if (!amount || !section.dropInEnabled || section.archived) {
    return { ok: false, code: "drop_in_unavailable" };
  }
  const month = bundleMonthOf(input.classDate);
  if (!month || !listDropInDates(section, input.today).includes(input.classDate)) {
    return { ok: false, code: "drop_in_date_invalid" };
  }
  const checked = checkBundleNotes(input.notes, false);
  if (!checked.ok) return checked;
  return {
    ok: true,
    quote: {
      cohortId: plan.cohortId,
      kind: "drop_in",
      status: "priced",
      sectionIds: [section.id],
      ...month,
      currency: plan.currency,
      monthlyTotal: amount,
      amountDue: amount,
      lines: [{ sectionId: section.id, sectionName: section.name, amount, state: "priced" }],
      reasons: [],
      notes: checked.notes,
      discountRequested: false,
      agreedTotal: null,
      classDate: input.classDate,
    },
  };
}

const MOVES: Record<DropInStatus, DropInStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["attended", "absent", "cancelled"],
  attended: ["absent", "paid"],
  absent: ["attended", "paid"],
  cancelled: [],
};

export function dropInMoves(from: DropInStatus): DropInStatus[] {
  return MOVES[from];
}

export function canMoveDropIn(from: DropInStatus, to: DropInStatus): boolean {
  return MOVES[from].includes(to);
}
