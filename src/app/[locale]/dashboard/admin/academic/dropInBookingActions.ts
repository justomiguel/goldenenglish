"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { recordSystemAudit } from "@/lib/analytics/server/recordSystemAudit";
import { revalidateAcademicSurfaces } from "@/app/[locale]/dashboard/admin/academic/revalidatePaths";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { adminBundleClient } from "@/lib/billing/bundlePricing/server/adminBundleClient";
import {
  loadDropInBookingsPage,
  type DropInBookingsPage,
} from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import { moveDropInBooking } from "@/lib/billing/bundlePricing/server/moveDropInBooking";
import { paymentMethodSchema } from "@/lib/billing/paymentMethod";
import { logServerActionException } from "@/lib/logging/serverActionLog";
import type { DropInStatus } from "@/types/bundlePricing";

const fail = (code: BundleFailure["code"]): BundleFailure => ({ ok: false, code });
const status = z.enum(["pending_payment", "paid", "attended", "absent", "cancelled"]);

export async function listDropInBookingsAction(
  input: unknown,
): Promise<{ ok: true; page: DropInBookingsPage } | BundleFailure> {
  const parsed = z
    .object({
      cohortId: z.string().min(1),
      sectionId: z.string().min(1).nullable().optional(),
      status: status.nullable().optional(),
      classDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      page: z.number().int().min(1).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.listDropIn");
    if (!gate.ok) return gate;
    const page = await loadDropInBookingsPage(gate.admin, parsed.data.cohortId, parsed.data);
    if (!page) return fail("bundle_not_available");
    return { ok: true, page };
  } catch (err) {
    await logServerActionException("bundle.listDropIn", err);
    return fail("bundle_quote_unavailable");
  }
}

export async function moveDropInBookingAction(
  input: unknown,
): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({
      locale: z.string().min(1),
      bookingId: z.string().min(1),
      to: status,
      method: paymentMethodSchema.nullable().optional(),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const gate = await adminBundleClient("bundle.moveDropIn");
    if (!gate.ok) return gate;
    const result = await moveDropInBooking(gate.admin, {
      bookingId: parsed.data.bookingId,
      to: parsed.data.to as DropInStatus,
      locale: parsed.data.locale,
      actorId: gate.actorId,
      method: parsed.data.method ?? null,
    });
    if (!result.ok) return result;
    await recordSystemAudit({
      action: "drop_in_status",
      resourceType: "drop_in_booking",
      resourceId: parsed.data.bookingId,
      payload: { to: parsed.data.to, from: result.from },
    });
    revalidateAcademicSurfaces(parsed.data.locale);
    revalidatePath(`/${parsed.data.locale}/dashboard/admin/registrations`);
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.moveDropIn", err);
    return fail("bundle_save_failed");
  }
}
