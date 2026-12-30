"use server";

import { z } from "zod";
import { auditSectionAction } from "@/lib/audit/domainAudit";
import { revalidatePath } from "next/cache";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { moveDropInBooking } from "@/lib/billing/bundlePricing/server/moveDropInBooking";
import { resolveIsAdminSession } from "@/lib/auth/resolveIsAdminSession";
import { userIsSectionTeacherOrAssistant } from "@/lib/academics/userIsSectionTeacherOrAssistant";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { logServerActionException, logServerAuthzDenied } from "@/lib/logging/serverActionLog";

const fail = (code: BundleFailure["code"]): BundleFailure => ({ ok: false, code });

export async function markDropInAttendanceAction(
  input: unknown,
): Promise<{ ok: true } | BundleFailure> {
  const parsed = z
    .object({
      locale: z.string().min(1),
      bookingId: z.string().min(1),
      sectionId: z.string().min(1),
      to: z.enum(["attended", "absent"]),
    })
    .safeParse(input);
  if (!parsed.success) return fail("bundle_request_invalid");
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      await logServerAuthzDenied("bundle.teacherDropIn", { code: "bundle_forbidden" });
      return fail("bundle_forbidden");
    }
    const isAdmin = await resolveIsAdminSession(supabase, user.id);
    const staff = isAdmin
      ? true
      : await userIsSectionTeacherOrAssistant(supabase, user.id, parsed.data.sectionId);
    if (!staff) {
      await logServerAuthzDenied("bundle.teacherDropIn", { code: "bundle_forbidden" });
      return fail("bundle_forbidden");
    }
    const admin = await createAdminClient();
    const result = await moveDropInBooking(admin, {
      bookingId: parsed.data.bookingId,
      to: parsed.data.to,
      locale: parsed.data.locale,
      actorId: user.id,
      teacherOnly: !isAdmin,
      sectionId: parsed.data.sectionId,
    });
    if (!result.ok) return result;
    await auditSectionAction({
      actorId: user.id,
      actorRole: isAdmin ? "admin" : "teacher",
      action: "update",
      resourceType: "drop_in_booking",
      resourceId: parsed.data.bookingId,
      summary: "Drop-in attendance updated",
      beforeValues: { status: result.from },
      afterValues: { status: parsed.data.to },
    });
    revalidatePath(`/${parsed.data.locale}/dashboard/teacher/sections/${parsed.data.sectionId}/attendance`);
    revalidatePath(`/${parsed.data.locale}/dashboard/assistant/sections/${parsed.data.sectionId}/attendance`);
    return { ok: true };
  } catch (err) {
    await logServerActionException("bundle.teacherDropIn", err);
    return fail("bundle_save_failed");
  }
}
