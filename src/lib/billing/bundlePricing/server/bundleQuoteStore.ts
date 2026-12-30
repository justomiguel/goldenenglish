import type { SupabaseClient } from "@supabase/supabase-js";
import { getDefaultSectionMaxStudents } from "@/lib/academics/getDefaultSectionMaxStudents";
import {
  buildBundleQuote,
  bundleQuoteChanged,
  type BundleQuoteDraft,
} from "@/lib/billing/bundlePricing/buildBundleQuote";
import { bundleSectionKey } from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import {
  BUNDLE_QUOTE_COLUMNS,
  bundleQuoteToRow,
  mapBundleQuote,
} from "@/lib/billing/bundlePricing/bundleRows";
import { buildDropInQuote } from "@/lib/billing/bundlePricing/dropInQuote";
import {
  BundleDbFailure,
  bundleCount,
  bundleDbFail,
  bundleFail,
  bundleRows,
  bundleToday,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlan } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { loadExistingBundleStudent } from "@/lib/billing/bundlePricing/server/loadStudentBundleFacts";
import { resolveExistingStudentByDni } from "@/lib/register/resolveExistingStudentByDni";
import type { BundlePlan, BundleQuote } from "@/types/bundlePricing";

export type BundleQuoteResult = { ok: true; quote: BundleQuoteDraft } | BundleFailure;

export async function loadBundleQuote(
  admin: SupabaseClient,
  registrationId: string,
): Promise<BundleQuote | null> {
  const rows = await bundleRows(
    admin.from("registration_bundle_quotes").select(BUNDLE_QUOTE_COLUMNS).eq("registration_id", registrationId),
  );
  return rows[0] ? mapBundleQuote(rows[0]) : null;
}

export async function saveBundleQuote(
  admin: SupabaseClient,
  registrationId: string,
  quote: BundleQuoteDraft,
  agreedBy: string | null = null,
): Promise<void> {
  const { error } = await admin.rpc("bundle_save_quote", {
    p_registration_id: registrationId,
    p_quote: bundleQuoteToRow(quote, agreedBy),
  });
  if (error) throw new BundleDbFailure(error);
}

export async function dropInHasSeat(admin: SupabaseClient, sectionId: string, classDate: string) {
  const head = { count: "exact", head: true } as const;
  const [sections, enrolled, booked] = await Promise.all([
    bundleRows(admin.from("academic_sections").select("max_students").eq("id", sectionId)),
    bundleCount(admin.from("section_enrollments").select("id", head).eq("section_id", sectionId).eq("status", "active")),
    bundleCount(
      admin.from("drop_in_bookings").select("id", head).eq("section_id", sectionId)
        .eq("class_date", classDate).in("status", ["paid", "attended", "absent"]),
    ),
  ]);
  const max = Number(sections[0]?.max_students) || getDefaultSectionMaxStudents();
  return enrolled + booked < max;
}

export async function dropInIsCancelled(admin: SupabaseClient, registrationId: string): Promise<boolean> {
  const rows = await bundleRows(admin.from("drop_in_bookings").select("status").eq("registration_id", registrationId));
  return rows[0]?.status === "cancelled";
}

export type BundleRequest = {
  sectionIds: string[];
  notes?: string | null;
  discountRequested?: boolean;
  /** Set for a single drop-in class. */
  classDate?: string | null;
};

export async function quoteBundleRequest(
  admin: SupabaseClient,
  plan: BundlePlan,
  request: BundleRequest,
  studentId: string | null,
): Promise<BundleQuoteResult> {
  const today = bundleToday();
  if (request.classDate) {
    if (request.sectionIds.length !== 1) return { ok: false, code: "bundle_request_invalid" };
    const sectionId = request.sectionIds[0];
    const result = buildDropInQuote({ plan, sectionId, classDate: request.classDate, today, notes: request.notes });
    if (!result.ok) return result;
    return (await dropInHasSeat(admin, sectionId, request.classDate)) ? result : { ok: false, code: "drop_in_full" };
  }
  const existing = await loadExistingBundleStudent(admin, plan, studentId);
  if (existing && request.sectionIds.length > 0 && request.sectionIds.every((id) => existing.sectionIds.includes(id))) {
    return { ok: false, code: "bundle_duplicate_request" };
  }
  return buildBundleQuote({ plan, ...request, today, existing });
}

export async function findBundleStudentId(admin: SupabaseClient, registrationId: string): Promise<string | null> {
  const [row] = await bundleRows(
    admin.from("registrations").select("dni, accepted_student_id").eq("id", registrationId),
  );
  if (!row) return null;
  if (row.accepted_student_id) return String(row.accepted_student_id);
  const found = await resolveExistingStudentByDni(admin, String(row.dni));
  return found.kind === "student" ? found.studentId : null;
}

/**
 * Quotes a registration again with current data and stores the result.
 * An agreed total stays while the set of sections is the same.
 * `agreedTotal` sets a new agreement from staff.
 */
export async function requoteBundleRegistration(
  admin: SupabaseClient,
  registrationId: string,
  change: { sectionIds?: string[]; agreedTotal?: number; agreedBy?: string } = {},
): Promise<{ ok: true; quote: BundleQuote; changed: boolean } | BundleFailure> {
  const scope = "bundle.requote";
  const meta = { registrationId };
  try {
    const today = bundleToday();
    const [plan, prev] = await Promise.all([loadBundlePlan(admin, today), loadBundleQuote(admin, registrationId)]);
    if (!plan) return bundleFail(scope, "bundle_not_available", meta);
    if (prev?.capturedAt) return bundleFail(scope, "bundle_already_paid", meta);
    const sectionIds = change.sectionIds ?? prev?.lines.map((l) => l.sectionId) ?? [];
    const open = { ...plan, isActive: plan.isActive || Boolean(prev) };

    let result: BundleQuoteResult;
    if (prev?.kind === "drop_in") {
      if (await dropInIsCancelled(admin, registrationId)) return bundleFail(scope, "bundle_registration_closed", meta);
      if (change.sectionIds) return bundleFail(scope, "bundle_not_available", meta);
      result = buildDropInQuote({ plan: open, sectionId: sectionIds[0], classDate: prev.classDate ?? "", today, notes: prev.notes });
      const total = change.agreedTotal ?? prev.agreedTotal;
      if (result.ok && total != null) {
        const lines = result.quote.lines.map((l) => ({ ...l, amount: total }));
        result = total > 0
          ? { ok: true, quote: { ...result.quote, monthlyTotal: total, amountDue: total, agreedTotal: total, lines } }
          : { ok: false, code: "bundle_amount_invalid" };
      }
      if (result.ok && !(await dropInHasSeat(admin, sectionIds[0], result.quote.classDate!))) {
        result = { ok: false, code: "drop_in_full" };
      }
    } else {
      const existing = await loadExistingBundleStudent(admin, plan, await findBundleStudentId(admin, registrationId));
      const input = { plan: open, sectionIds, today, existing, notes: prev?.notes, discountRequested: prev?.discountRequested };
      const total = change.agreedTotal ?? prev?.agreedTotal ?? null;
      let sectionKey = bundleSectionKey(prev?.sectionIds ?? []);
      if (change.agreedTotal != null) {
        const plain = buildBundleQuote(input);
        if (plain.ok) sectionKey = bundleSectionKey(plain.quote.sectionIds);
      }
      result = buildBundleQuote({ ...input, agreement: total == null ? null : { sectionKey, total } });
    }
    if (!result.ok) return bundleFail(scope, result.code, meta);

    const changed = !prev || bundleQuoteChanged(prev, result.quote);
    if (changed || change.agreedTotal != null) {
      await saveBundleQuote(admin, registrationId, result.quote, change.agreedBy ?? prev?.agreedBy ?? null);
    }
    const quote = await loadBundleQuote(admin, registrationId);
    return quote ? { ok: true, quote, changed } : bundleFail(scope, "bundle_quote_missing", meta);
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_quote_unavailable", meta);
  }
}
