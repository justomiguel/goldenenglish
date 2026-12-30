import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { canMoveDropIn } from "@/lib/billing/bundlePricing/dropInQuote";
import { bundleDbFail, bundleFail, bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { closeCancelledDropInPay } from "@/lib/billing/bundlePricing/server/closeCancelledDropInPay";
import { asDropInStatus } from "@/lib/billing/bundlePricing/server/mapDropInBooking";
import { settleBundleRegistration } from "@/lib/billing/bundlePricing/server/settleBundleRegistration";
import { paymentMethodSchema, type PaymentMethod } from "@/lib/billing/paymentMethod";
import type { DropInStatus } from "@/types/bundlePricing";

export type MoveDropInInput = {
  bookingId: string;
  to: DropInStatus;
  locale: string;
  actorId: string;
  method?: PaymentMethod | null;
  teacherOnly?: boolean;
  /** Section that the caller may manage. */
  sectionId?: string;
};

async function loadBooking(admin: SupabaseClient, bookingId: string) {
  const [row] = await bundleRows(
    admin.from("drop_in_bookings").select("id, registration_id, section_id, status").eq("id", bookingId),
  );
  return row ?? null;
}

/** Moves a booking. Marking paid uses settleBundleRegistration. */
export async function moveDropInBooking(
  admin: SupabaseClient,
  input: MoveDropInInput,
): Promise<{ ok: true; from: DropInStatus; sectionId: string } | BundleFailure> {
  const scope = "bundle.moveDropIn";
  try {
    const row = await loadBooking(admin, input.bookingId);
    const from = asDropInStatus(row?.status);
    if (!row || !from) return bundleFail(scope, "drop_in_status_invalid", { bookingId: input.bookingId });
    const sectionId = String(row.section_id);
    const registrationId = String(row.registration_id);
    if (input.sectionId && input.sectionId !== sectionId) {
      return bundleFail(scope, "bundle_forbidden", { bookingId: input.bookingId });
    }
    if (input.teacherOnly && input.to !== "attended" && input.to !== "absent") {
      return bundleFail(scope, "bundle_forbidden", { bookingId: input.bookingId });
    }
    if (input.to === "paid" && from === "pending_payment") {
      const method = paymentMethodSchema.safeParse(input.method);
      if (!method.success) return bundleFail(scope, "bundle_payment_required", { bookingId: input.bookingId });
      const settled = await settleBundleRegistration({
        admin,
        registrationId,
        locale: input.locale,
        payment: { method: method.data },
        actorId: input.actorId,
      });
      if (!settled.ok) return { ok: false, code: settled.code as BundleFailure["code"] };
      return { ok: true, from, sectionId };
    }
    if (!canMoveDropIn(from, input.to)) {
      return bundleFail(scope, "drop_in_status_invalid", { bookingId: input.bookingId, from, to: input.to });
    }
    const moved = await bundleRows(
      admin
        .from("drop_in_bookings")
        .update({ status: input.to, updated_at: new Date().toISOString() })
        .eq("id", input.bookingId)
        .eq("status", from)
        .select("id"),
    );
    if (moved.length === 0) {
      return bundleFail(scope, "drop_in_status_invalid", { bookingId: input.bookingId, from, to: input.to });
    }
    if (from === "pending_payment" && input.to === "cancelled") {
      await closeCancelledDropInPay(admin, registrationId);
    }
    return { ok: true, from, sectionId };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_save_failed", { bookingId: input.bookingId });
  }
}
