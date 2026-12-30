import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { bundleQuoteToRow } from "@/lib/billing/bundlePricing/bundleRows";
import type { BundlePlan } from "@/types/bundlePricing";
import { bundlePlanFixture } from "./bundlePlanFixture";
import { fakeBundleDb, type FakeRow } from "./fakeBundleDb";

export const BUNDLE_TEST_TODAY = "2026-12-30";

/** Stored quote row for the fixture plan. */
export function bundleQuoteRow(sectionIds: string[], over: FakeRow = {}): FakeRow {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds, today: BUNDLE_TEST_TODAY });
  if (!result.ok) throw new Error(result.code);
  return {
    registration_id: "reg",
    ...bundleQuoteToRow(result.quote),
    student_id: null,
    captured_at: null,
    ...over,
  };
}

/** Fake database that holds the fixture plan and emulates the bundle RPCs. */
export function bundleDbFixture(extra: Record<string, FakeRow[]> = {}, plan: BundlePlan = bundlePlanFixture()) {
  const db = fakeBundleDb({
    cohort_bundle_price_plans: [
      {
        id: plan.id,
        cohort_id: plan.cohortId,
        currency: plan.currency,
        is_active: plan.isActive,
        drop_in_amount: plan.dropInAmount,
        allow_discount_request: plan.allowDiscountRequest,
      },
    ],
    cohort_bundle_price_groups: plan.groups.map((g, i) => ({
      id: g.id,
      plan_id: plan.id,
      name: g.name,
      description: g.description,
      role: g.role,
      count_unit: g.unit,
      tiers: g.tiers,
      addon_amount: g.addonAmount,
      review_with_other_programs: g.reviewWithOtherPrograms,
      position: i,
    })),
    cohort_bundle_price_sections: plan.sections.map((s) => ({
      section_id: s.id,
      plan_id: plan.id,
      group_id: s.groupId,
      drop_in_enabled: s.dropInEnabled,
    })),
    cohort_bundle_included_sections: plan.sections.flatMap((s) =>
      s.includedSectionIds.map((id) => ({ plan_id: plan.id, section_id: s.id, included_section_id: id })),
    ),
    academic_sections: [
      ...plan.sections.map((s) => ({
        id: s.id,
        cohort_id: plan.cohortId,
        name: s.name,
        schedule_slots: s.slots,
        starts_on: s.startsOn,
        ends_on: s.endsOn,
        archived_at: s.archived ? "2026-12-01" : null,
        max_students: 30,
      })),
      { id: "other", cohort_id: "other-cohort", name: "Other", schedule_slots: [] },
    ],
    academic_cohorts: [{ id: plan.cohortId, default_monthly_fee: 20000 }],
    registrations: [{ id: "reg", dni: "12345678", status: "new", fee_captured: false, pay_token: "tok" }],
    ...extra,
  });
  const quotes = () => (db.tables.registration_bundle_quotes ??= []);
  const save = (id: unknown, quote: unknown) => {
    db.tables.registration_bundle_quotes = [
      ...quotes().filter((q) => q.registration_id !== id),
      { registration_id: id, student_id: null, captured_at: null, ...(quote as FakeRow) },
    ];
  };
  db.rpc.bundle_save_quote = (a) => (save(a.p_registration_id, a.p_quote), {});
  db.rpc.bundle_create_registration = (a) => {
    db.tables.registrations.push({ id: "reg-new", status: "new", ...(a.p_registration as FakeRow) });
    save("reg-new", a.p_quote);
    return { data: "reg-new" };
  };
  db.rpc.bundle_replace_charges = (a) => {
    const kept = (db.tables.student_bundle_month_charges ?? []).filter((c) => c.student_id !== a.p_student_id);
    db.tables.student_bundle_month_charges = [
      ...kept,
      ...(a.p_charges as FakeRow[]).map((c) => ({ ...c, student_id: a.p_student_id, cohort_id: a.p_cohort_id })),
    ];
    for (const s of db.tables.student_bundle_sync_state ?? []) {
      if (s.student_id === a.p_student_id) Object.assign(s, { stale: false, synced_version: a.p_version });
    }
    return { data: true };
  };
  db.rpc.bundle_capture = (a) => {
    const q = quotes().find((r) => r.registration_id === a.p_registration_id)!;
    if (q.captured_at) return { data: { already: true, payment_ids: ["pay"] } };
    Object.assign(q, { captured_at: "2026-12-30T12:00:00Z", student_id: a.p_student_id });
    return { data: { already: false, payment_ids: ["pay"] } };
  };
  db.rpc.bundle_revert = (a) => {
    const q = quotes().find((r) => r.registration_id === a.p_registration_id)!;
    q.captured_at = null;
    return { data: { payment_ids: ["pay"], enrollment_ids: ["enr"] } };
  };
  return db;
}
