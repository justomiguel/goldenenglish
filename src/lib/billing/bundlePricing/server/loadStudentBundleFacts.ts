import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleExistingStudent } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type {
  BundleEnrollment,
  BundleFixedPayment,
} from "@/lib/billing/bundlePricing/buildStudentBundleCharges";
import {
  bundleMonthKey,
  bundleMonthOf,
  compareBundleMonths,
} from "@/lib/billing/bundlePricing/bundleMonths";
import { parseBundleLines, type BundleRow } from "@/lib/billing/bundlePricing/bundleRows";
import { allBundleRows, bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import type { BundleAgreement, BundlePlan, BundleYearMonth } from "@/types/bundlePricing";

export type StudentBundleFacts = {
  enrollments: BundleEnrollment[];
  agreements: BundleAgreement[];
  fixed: BundleFixedPayment[];
};

function groupByStudent(rows: BundleRow[]) {
  const out = new Map<string, BundleRow[]>();
  for (const row of rows) {
    const id = String(row.student_id);
    const bucket = out.get(id);
    if (bucket) bucket.push(row);
    else out.set(id, [row]);
  }
  return out;
}

/** Reads enrollments, agreements, and fixed payments. Pass at most 100 students. */
export async function loadStudentBundleFacts(
  admin: SupabaseClient,
  plan: BundlePlan,
  studentIds: string[],
): Promise<Map<string, StudentBundleFacts>> {
  const sectionIds = plan.sections.map((s) => s.id);
  const [enrollments, agreements, payments, quotes, charges] = await Promise.all([
    allBundleRows((a, b) =>
      admin.from("section_enrollments").select("student_id, section_id, created_at")
        .in("student_id", studentIds).in("section_id", sectionIds).eq("status", "active")
        .order("id").range(a, b),
    ),
    allBundleRows((a, b) =>
      admin.from("student_bundle_agreements").select("student_id, section_key, total")
        .in("student_id", studentIds).eq("cohort_id", plan.cohortId)
        .order("student_id").order("section_key").range(a, b),
    ),
    allBundleRows((a, b) =>
      admin.from("payments").select("student_id, section_id, year, month, amount, payment_kind")
        .in("student_id", studentIds).in("section_id", sectionIds)
        .in("status", ["approved", "pending", "exempt"]).is("superseded_at", null)
        .order("id").range(a, b),
    ),
    allBundleRows((a, b) =>
      admin.from("registration_bundle_quotes").select("student_id, year, month, lines")
        .in("student_id", studentIds).eq("cohort_id", plan.cohortId).eq("kind", "bundle")
        .not("captured_at", "is", null).order("registration_id").range(a, b),
    ),
    allBundleRows((a, b) =>
      admin.from("student_bundle_month_charges").select("student_id, section_id, year, month, amount")
        .in("student_id", studentIds).eq("cohort_id", plan.cohortId).eq("state", "priced")
        .order("student_id").order("section_id").order("year").order("month").range(a, b),
    ),
  ]);
  const [e, a, p, q, c] = [enrollments, agreements, payments, quotes, charges].map(groupByStudent);
  const ym = (r: BundleRow): BundleYearMonth => ({ year: Number(r.year), month: Number(r.month) });
  const key = (r: BundleRow) => `${r.section_id}:${bundleMonthKey(ym(r))}`;

  return new Map(
    studentIds.map((id) => {
      // A quote can start after the enrollment month. Billing starts in the quoted month.
      const quoted = new Map<string, BundleYearMonth>();
      for (const row of q.get(id) ?? []) {
        for (const line of parseBundleLines(row.lines)) {
          const prev = quoted.get(line.sectionId);
          if (!prev || compareBundleMonths(ym(row), prev) > 0) quoted.set(line.sectionId, ym(row));
        }
      }
      // The stored charge is the amount before scholarships.
      const stored = new Map((c.get(id) ?? []).map((r) => [key(r), Number(r.amount)]));
      const facts: StudentBundleFacts = {
        enrollments: (e.get(id) ?? []).map((r) => {
          const sectionId = String(r.section_id);
          const enrolledOn = bundleToday(new Date(String(r.created_at)));
          const start = quoted.get(sectionId);
          const later = start && compareBundleMonths(start, bundleMonthOf(enrolledOn)!) > 0;
          return { sectionId, enrolledOn: later ? `${bundleMonthKey(start)}-01` : enrolledOn };
        }),
        agreements: (a.get(id) ?? []).map((r) => ({
          sectionKey: String(r.section_key),
          total: Number(r.total),
        })),
        // Some databases also store extra charges in payments. Those rows are not tuition.
        fixed: (p.get(id) ?? []).filter((r) => r.payment_kind !== "section_extra").map((r) => ({
          ...ym(r),
          sectionId: String(r.section_id),
          amount: stored.get(key(r)) || Number(r.amount) || 0,
        })),
      };
      return [id, facts];
    }),
  );
}

export async function loadExistingBundleStudent(
  admin: SupabaseClient,
  plan: BundlePlan,
  studentId: string | null | undefined,
): Promise<BundleExistingStudent | null> {
  if (!studentId) return null;
  const facts = (await loadStudentBundleFacts(admin, plan, [studentId])).get(studentId)!;
  return {
    sectionIds: facts.enrollments.map((e) => e.sectionId),
    agreements: facts.agreements,
    paid: facts.fixed,
  };
}
