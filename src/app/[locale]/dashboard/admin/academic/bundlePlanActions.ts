"use server";

import { z } from "zod";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { revalidateAcademicSurfaces } from "@/app/[locale]/dashboard/admin/academic/revalidatePaths";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { adminBundleClient } from "@/lib/billing/bundlePricing/server/adminBundleClient";
import { assignBundleSections } from "@/lib/billing/bundlePricing/server/assignBundleSections";
import { deleteBundleGroup, saveBundleGroup } from "@/lib/billing/bundlePricing/server/saveBundleGroup";
import { saveBundleInclusions } from "@/lib/billing/bundlePricing/server/saveBundleInclusions";
import { saveBundlePlanSettings } from "@/lib/billing/bundlePricing/server/saveBundlePlanSettings";
import { logServerActionException } from "@/lib/logging/serverActionLog";

const locale = z.string().min(1);
const id = z.string().min(1);
const fail = (code: BundleFailure["code"]): BundleFailure => ({ ok: false, code });

async function finish(
  localeValue: string,
  action: string,
  resourceId: string,
  payload: Record<string, unknown>,
) {
  await recordSystemAudit({ action, resourceType: "cohort_bundle_price_plan", resourceId, payload });
  revalidateAcademicSurfaces(localeValue);
}

export async function saveBundlePlanSettingsAction(input: unknown): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({
      locale,
      cohortId: id,
      isActive: z.boolean(),
      dropInAmount: z.union([z.string(), z.number(), z.null()]),
      allowDiscountRequest: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.savePlanSettings");
    if (!gate.ok) return gate;
    const result = await saveBundlePlanSettings(gate.admin, parsed.data.cohortId, parsed.data);
    if (!result.ok) return result;
    await finish(parsed.data.locale, "bundle_plan_settings", parsed.data.cohortId, {
      isActive: parsed.data.isActive,
    });
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.savePlanSettings", err);
    return fail("bundle_save_failed");
  }
}

export async function saveBundleGroupAction(input: unknown): Promise<{ ok: true; id: string } | BundleFailure> {
  const parsed = z
    .object({
      locale,
      cohortId: id,
      id: id.nullable().optional(),
      name: z.string(),
      description: z.string().nullable().optional(),
      role: z.enum(["program", "addon"]),
      unit: z.enum(["weekly_slot", "section"]),
      tiers: z.array(z.object({ units: z.number(), amount: z.number() })),
      addonAmount: z.number().nullable().optional(),
      reviewWithOtherPrograms: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.saveGroup");
    if (!gate.ok) return gate;
    const result = await saveBundleGroup(gate.admin, parsed.data.cohortId, {
      ...parsed.data,
      description: parsed.data.description ?? null,
      addonAmount: parsed.data.addonAmount ?? null,
    });
    if (!result.ok) return result;
    await finish(parsed.data.locale, "bundle_group_save", result.id, { cohortId: parsed.data.cohortId });
    return result;
  } catch (err) {
    await logServerActionException("bundle.saveGroup", err);
    return fail("bundle_save_failed");
  }
}

export async function deleteBundleGroupAction(input: unknown): Promise<{ ok: true } | BundleFailure> {
  const parsed = z.object({ locale, cohortId: id, groupId: id }).safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.deleteGroup");
    if (!gate.ok) return gate;
    const result = await deleteBundleGroup(gate.admin, parsed.data.cohortId, parsed.data.groupId);
    if (!result.ok) return result;
    await finish(parsed.data.locale, "bundle_group_delete", parsed.data.groupId, {
      cohortId: parsed.data.cohortId,
    });
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.deleteGroup", err);
    return fail("bundle_save_failed");
  }
}

export async function assignBundleSectionsAction(input: unknown): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({
      locale,
      cohortId: id,
      rows: z.array(
        z.object({
          sectionId: id,
          groupId: id.nullable(),
          dropInEnabled: z.boolean(),
        }),
      ),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.assignSections");
    if (!gate.ok) return gate;
    const result = await assignBundleSections(gate.admin, parsed.data.cohortId, parsed.data.rows);
    if (!result.ok) return result;
    await finish(parsed.data.locale, "bundle_sections_assign", parsed.data.cohortId, {
      count: parsed.data.rows.length,
    });
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.assignSections", err);
    return fail("bundle_save_failed");
  }
}

export async function saveBundleInclusionsAction(input: unknown): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({ locale, cohortId: id, sectionId: id, includedIds: z.array(id) })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.saveInclusions");
    if (!gate.ok) return gate;
    const result = await saveBundleInclusions(
      gate.admin,
      parsed.data.cohortId,
      parsed.data.sectionId,
      parsed.data.includedIds,
    );
    if (!result.ok) return result;
    await finish(parsed.data.locale, "bundle_inclusions_save", parsed.data.sectionId, {
      cohortId: parsed.data.cohortId,
    });
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.saveInclusions", err);
    return fail("bundle_save_failed");
  }
}
