"use server";

import { z } from "zod";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { adminBundleClient } from "@/lib/billing/bundlePricing/server/adminBundleClient";
import {
  removeStudentBundleAgreement,
  saveStudentBundleAgreement,
} from "@/lib/billing/bundlePricing/server/saveStudentBundleAgreement";
import { revalidateStudentBillingPaths } from "@/app/[locale]/dashboard/admin/users/[userId]/billing/revalidateStudentBilling";
import { logServerActionException } from "@/lib/logging/serverActionLog";

const fail = (code: BundleFailure["code"]): BundleFailure => ({ ok: false, code });
const locale = z.enum(["en", "es", "pt"]);
const studentId = z.string().uuid();
const sectionKey = z.string().min(1);

async function finish(
  localeValue: string,
  student: string,
  action: string,
  payload: Record<string, unknown>,
) {
  await recordSystemAudit({
    action,
    resourceType: "student_bundle_agreement",
    resourceId: student,
    payload,
  });
  revalidateStudentBillingPaths(localeValue, student);
}

function zodCode(error: z.ZodError): BundleFailure["code"] {
  const paths = error.issues.map((issue) => String(issue.path[0] ?? ""));
  if (paths.includes("total")) return "bundle_amount_invalid";
  return "bundle_request_invalid";
}

export async function saveStudentBundleAgreementAction(
  input: unknown,
): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({ locale, studentId, sectionKey, total: z.string() })
    .safeParse(input);
  if (!parsed.success) return fail(zodCode(parsed.error));
  try {
    const gate = await adminBundleClient("bundle.saveAgreement");
    if (!gate.ok) return gate;
    const result = await saveStudentBundleAgreement(gate.admin, {
      studentId: parsed.data.studentId,
      sectionKey: parsed.data.sectionKey,
      total: parsed.data.total,
      actorId: gate.actorId,
    });
    if (!result.ok && result.code !== "bundle_charges_not_updated") return result;
    await finish(parsed.data.locale, parsed.data.studentId, "bundle_agreement_save", {
      sectionKey: parsed.data.sectionKey,
      total: parsed.data.total,
    });
    return result;
  } catch (err) {
    await logServerActionException("bundle.saveAgreement", err, { studentId: parsed.data.studentId });
    return fail("bundle_save_failed");
  }
}

export async function removeStudentBundleAgreementAction(
  input: unknown,
): Promise<{ ok: true } | BundleFailure> {
  const parsed = z.object({ locale, studentId, sectionKey }).safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.removeAgreement");
    if (!gate.ok) return gate;
    const result = await removeStudentBundleAgreement(gate.admin, {
      studentId: parsed.data.studentId,
      sectionKey: parsed.data.sectionKey,
    });
    if (!result.ok && result.code !== "bundle_charges_not_updated") return result;
    await finish(parsed.data.locale, parsed.data.studentId, "bundle_agreement_remove", {
      sectionKey: parsed.data.sectionKey,
    });
    return result;
  } catch (err) {
    await logServerActionException("bundle.removeAgreement", err, { studentId: parsed.data.studentId });
    return fail("bundle_save_failed");
  }
}
