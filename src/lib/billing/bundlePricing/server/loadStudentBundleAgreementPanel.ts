import type { SupabaseClient } from "@supabase/supabase-js";
import {
  toStudentBundleAgreementPanel,
  type StudentBundleAgreementLoad,
} from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";
import { optionalBundleClient } from "@/lib/billing/bundlePricing/server/optionalBundleClient";
import { loadStudentBundleAgreementSets } from "@/lib/billing/bundlePricing/server/loadStudentBundleAgreementSets";

/** Loads the staff agreement panel. Hidden when the student is outside the plan. */
export async function loadStudentBundleAgreementPanel(
  studentId: string,
  client?: SupabaseClient | null,
): Promise<StudentBundleAgreementLoad> {
  const admin = client === undefined ? await optionalBundleClient() : client;
  if (!admin) return { kind: "hidden" };
  const loaded = await loadStudentBundleAgreementSets(admin, studentId);
  if (loaded.kind !== "ready") return loaded;
  return { kind: "ready", data: toStudentBundleAgreementPanel(loaded.sets) };
}
