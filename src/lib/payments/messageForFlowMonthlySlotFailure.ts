import { bundleMonthFailureMessage, type BundleMonthFailureSource } from "@/lib/payments/bundleMonthFailureMessage";
import type { Dictionary } from "@/types/i18n";
import type { StudentPaymentSlotFailureReason } from "@/lib/billing/resolveStudentPaymentSlot";

/** User-facing message when Flow checkout cannot open because the payment row could not be resolved. */
export function messageForFlowMonthlySlotFailure(
  pe: Dictionary["actionErrors"]["payment"],
  slotReason: StudentPaymentSlotFailureReason | undefined,
  bundle?: BundleMonthFailureSource,
): string {
  if (slotReason === "upload_failed") return pe.paymentSlotSaveFailed;
  if (slotReason === "already_processed") return pe.alreadyProcessed;
  if (slotReason === "month_exempt") return pe.monthExempt;
  if (slotReason === "forbidden") return pe.forbidden;
  if (slotReason === "future_month_not_allowed") return pe.futureMonthNotAllowed;
  const bundleMessage = bundleMonthFailureMessage(slotReason, bundle);
  if (bundleMessage) return bundleMessage;
  return pe.slotNotFound;
}
