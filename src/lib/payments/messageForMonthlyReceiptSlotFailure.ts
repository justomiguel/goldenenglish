import { bundleMonthFailureMessage, isBundleMonthFailure } from "@/lib/payments/bundleMonthFailureMessage";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Dictionary } from "@/types/i18n";
import type { StudentPaymentSlotFailureReason } from "@/lib/billing/resolveStudentPaymentSlot";

type PaymentPe = Dictionary["actionErrors"]["payment"];

/** Maps a receipt slot failure to a sentence. Bundle states use their own coded sentence. */
export async function messageForMonthlyReceiptSlotFailure(
  pe: PaymentPe,
  reason: StudentPaymentSlotFailureReason,
  locale: string,
): Promise<string> {
  if (reason === "forbidden") return pe.forbidden;
  if (reason === "already_processed") return pe.alreadyProcessed;
  if (reason === "month_exempt") return pe.monthExempt;
  if (reason === "future_month_not_allowed") return pe.futureMonthNotAllowed;
  if (reason === "upload_failed") return pe.paymentSlotSaveFailed;
  if (isBundleMonthFailure(reason)) {
    return bundleMonthFailureMessage(reason, await getDictionary(locale)) ?? pe.slotNotFound;
  }
  return pe.slotNotFound;
}
