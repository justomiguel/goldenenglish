import type { SupabaseClient } from "@supabase/supabase-js";
import { bundleRows } from "@/lib/billing/bundlePricing/server/bundleDb";
import { generateRegistrationPayToken } from "@/lib/register/generateRegistrationPayToken";

/**
 * Stops a later payment after staff cancel an unpaid booking.
 * The old pay link stops working. `dropInIsCancelled` blocks every other pay path.
 */
export async function closeCancelledDropInPay(
  admin: SupabaseClient,
  registrationId: string,
): Promise<void> {
  await bundleRows(
    admin
      .from("registrations")
      .update({
        pay_token: generateRegistrationPayToken(),
        intake_state: "none",
        enrollment_fee_mail_sent_at: null,
      })
      .eq("id", registrationId)
      .eq("fee_captured", false),
  );
}
