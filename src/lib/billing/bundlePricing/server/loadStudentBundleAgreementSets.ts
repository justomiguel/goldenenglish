import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildBundleAgreementSets,
  type BundleAgreementSet,
} from "@/lib/billing/bundlePricing/buildBundleAgreementSets";
import { bundleMonthOf } from "@/lib/billing/bundlePricing/bundleMonths";
import {
  allBundleRows,
  bundleDbFail,
  bundleFail,
  bundleRows,
  bundleToday,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundleCharges } from "@/lib/billing/bundlePricing/server/loadBundleCharges";
import { loadBundlePlan, loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { loadStudentBundleFacts } from "@/lib/billing/bundlePricing/server/loadStudentBundleFacts";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import type { BundlePlan } from "@/types/bundlePricing";

export type StudentBundleAgreementSetsLoad =
  | { kind: "hidden" }
  | { kind: "error"; code: BundleErrorCode }
  | { kind: "ready"; plan: BundlePlan; sets: BundleAgreementSet[] };

async function studentInPlanCohort(
  admin: SupabaseClient,
  studentId: string,
  cohortId: string,
): Promise<boolean> {
  const sections = await bundleRows(
    admin.from("academic_sections").select("id").eq("cohort_id", cohortId).limit(1000),
  );
  const ids = sections.map((row) => String(row.id));
  if (ids.length === 0) return false;
  const enrollments = await allBundleRows((from, to) =>
    admin
      .from("section_enrollments")
      .select("id, section_id")
      .eq("student_id", studentId)
      .eq("status", "active")
      .in("section_id", ids)
      .order("id")
      .range(from, to),
  );
  return enrollments.length > 0;
}

/** Open sets from the current month. Hidden when the student is outside the plan. */
export async function loadStudentBundleAgreementSets(
  admin: SupabaseClient,
  studentId: string,
): Promise<StudentBundleAgreementSetsLoad> {
  const ref = await loadBundlePlanRef(admin);
  if (!ref?.isActive) return { kind: "hidden" };
  let inCohort = false;
  try {
    inCohort = await studentInPlanCohort(admin, studentId, ref.cohortId);
  } catch (err) {
    await bundleDbFail("bundle.agreementMembership", err, "bundle_quote_unavailable", { studentId });
    return { kind: "hidden" };
  }
  if (!inCohort) return { kind: "hidden" };
  try {
    const plan = await loadBundlePlan(admin);
    if (!plan) {
      await bundleFail("bundle.loadAgreementSets", "bundle_quote_unavailable", { studentId });
      return { kind: "error", code: "bundle_quote_unavailable" };
    }
    if (!plan.isActive) return { kind: "hidden" };
    const charges = await loadBundleCharges(
      { studentIds: [studentId], sectionIds: plan.sections.map((section) => section.id) },
      admin,
    );
    const facts = (await loadStudentBundleFacts(admin, plan, [studentId])).get(studentId);
    if (!facts || facts.enrollments.length === 0) return { kind: "hidden" };
    const from = bundleMonthOf(bundleToday());
    if (!from) {
      await bundleFail("bundle.loadAgreementSets", "bundle_quote_unavailable", { studentId });
      return { kind: "error", code: "bundle_quote_unavailable" };
    }
    const sets = buildBundleAgreementSets({
      plan,
      enrollments: facts.enrollments,
      agreements: facts.agreements,
      fixed: facts.fixed,
      charges: charges.charges.filter((row) => row.studentId === studentId),
      from,
    });
    if (sets.length === 0) return { kind: "hidden" };
    return { kind: "ready", plan, sets };
  } catch (err) {
    await bundleDbFail("bundle.loadAgreementSets", err, "bundle_quote_unavailable", { studentId });
    return { kind: "error", code: "bundle_quote_unavailable" };
  }
}
