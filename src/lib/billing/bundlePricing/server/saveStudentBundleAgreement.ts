import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { parseBundleAmount } from "@/lib/billing/bundlePricing/validateBundlePlan";
import { bundleDbFail, bundleFail } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlanRef } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import {
  loadStudentBundleAgreementSets,
  type StudentBundleAgreementSetsLoad,
} from "@/lib/billing/bundlePricing/server/loadStudentBundleAgreementSets";
import { syncBundleCharges } from "@/lib/billing/bundlePricing/server/syncBundleCharges";
import type { BundleAgreementSet } from "@/lib/billing/bundlePricing/buildBundleAgreementSets";
import type { BundlePlan } from "@/types/bundlePricing";

export type SaveStudentBundleAgreementResult =
  | { ok: true }
  | { ok: false; code: BundleErrorCode };

async function openSet(
  admin: SupabaseClient,
  studentId: string,
  sectionKey: string,
): Promise<
  | { kind: "error"; code: BundleErrorCode }
  | { kind: "ready"; plan: BundlePlan; sets: BundleAgreementSet[] }
> {
  const loaded: StudentBundleAgreementSetsLoad = await loadStudentBundleAgreementSets(admin, studentId);
  if (loaded.kind === "error") return loaded;
  if (loaded.kind !== "ready" || !loaded.sets.some((set) => set.sectionKey === sectionKey)) {
    const ref = await loadBundlePlanRef(admin);
    const code: BundleErrorCode = ref?.isActive ? "bundle_agreement_stale" : "bundle_not_available";
    await bundleFail("bundle.agreementSet", code, { studentId, sectionKey });
    return { kind: "error", code };
  }
  return loaded;
}

async function afterWrite(admin: SupabaseClient, studentId: string): Promise<SaveStudentBundleAgreementResult> {
  const synced = await syncBundleCharges(admin, [studentId]);
  return synced ? { ok: true } : { ok: false, code: "bundle_charges_not_updated" };
}

export async function saveStudentBundleAgreement(
  admin: SupabaseClient,
  input: { studentId: string; sectionKey: string; total: unknown; actorId: string },
): Promise<SaveStudentBundleAgreementResult> {
  try {
    const loaded = await openSet(admin, input.studentId, input.sectionKey);
    if (loaded.kind === "error") return { ok: false, code: loaded.code };
    const total = parseBundleAmount(input.total, loaded.plan.currency);
    if (total == null) {
      return bundleFail("bundle.saveAgreement", "bundle_amount_invalid", { studentId: input.studentId });
    }
    const { error } = await admin.from("student_bundle_agreements").upsert(
      {
        student_id: input.studentId,
        cohort_id: loaded.plan.cohortId,
        section_key: input.sectionKey,
        total,
        agreed_by: input.actorId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "student_id,cohort_id,section_key" },
    );
    if (error) return bundleDbFail("bundle.saveAgreement", error, "bundle_save_failed", { studentId: input.studentId });
    return afterWrite(admin, input.studentId);
  } catch (err) {
    return bundleDbFail("bundle.saveAgreement", err, "bundle_save_failed", { studentId: input.studentId });
  }
}

export async function removeStudentBundleAgreement(
  admin: SupabaseClient,
  input: { studentId: string; sectionKey: string },
): Promise<SaveStudentBundleAgreementResult> {
  try {
    const loaded = await openSet(admin, input.studentId, input.sectionKey);
    if (loaded.kind === "error") return { ok: false, code: loaded.code };
    const { error } = await admin
      .from("student_bundle_agreements")
      .delete()
      .eq("student_id", input.studentId)
      .eq("cohort_id", loaded.plan.cohortId)
      .eq("section_key", input.sectionKey);
    if (error) {
      return bundleDbFail("bundle.removeAgreement", error, "bundle_save_failed", { studentId: input.studentId });
    }
    return afterWrite(admin, input.studentId);
  } catch (err) {
    return bundleDbFail("bundle.removeAgreement", err, "bundle_save_failed", { studentId: input.studentId });
  }
}
