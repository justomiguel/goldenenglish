/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { messageForMonthlyReceiptSlotFailure } from "@/lib/payments/messageForMonthlyReceiptSlotFailure";
import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { dictEn } from "@/test/dictEn";

// REGRESSION CHECK: included and needs_review must show billing copy, not a generic slot miss.

const pe = dictEn.actionErrors.payment;

describe("messageForMonthlyReceiptSlotFailure", () => {
  it("maps known slot reasons", async () => {
    await expect(messageForMonthlyReceiptSlotFailure(pe, "forbidden", "en")).resolves.toBe(pe.forbidden);
    await expect(messageForMonthlyReceiptSlotFailure(pe, "already_processed", "en")).resolves.toBe(
      pe.alreadyProcessed,
    );
    await expect(messageForMonthlyReceiptSlotFailure(pe, "month_exempt", "en")).resolves.toBe(pe.monthExempt);
    await expect(messageForMonthlyReceiptSlotFailure(pe, "future_month_not_allowed", "en")).resolves.toBe(
      pe.futureMonthNotAllowed,
    );
    await expect(messageForMonthlyReceiptSlotFailure(pe, "upload_failed", "en")).resolves.toBe(
      pe.paymentSlotSaveFailed,
    );
    await expect(messageForMonthlyReceiptSlotFailure(pe, "no_plan", "en")).resolves.toBe(pe.slotNotFound);
  });

  it("maps bundle reasons to billing copy", async () => {
    await expect(messageForMonthlyReceiptSlotFailure(pe, "bundle_included", "en")).resolves.toBe(
      bundleFailureMessage("bundle_included", dictEn.bundlePricing.errors),
    );
    await expect(messageForMonthlyReceiptSlotFailure(pe, "bundle_month_review_pending", "en")).resolves.toBe(
      bundleFailureMessage("bundle_month_review_pending", dictEn.bundlePricing.errors),
    );
  });
});
