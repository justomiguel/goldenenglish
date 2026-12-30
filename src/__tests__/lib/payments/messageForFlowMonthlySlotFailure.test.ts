import { describe, expect, it } from "vitest";
import { messageForFlowMonthlySlotFailure } from "@/lib/payments/messageForFlowMonthlySlotFailure";
import type { Dictionary } from "@/types/i18n";
import dict from "@/dictionaries/en.json";

const pe = (dict as Dictionary).actionErrors.payment;

describe("messageForFlowMonthlySlotFailure", () => {
  it("maps upload_failed to paymentSlotSaveFailed (RLS / row create)", () => {
    expect(messageForFlowMonthlySlotFailure(pe, "upload_failed")).toBe(pe.paymentSlotSaveFailed);
  });

  it("maps bundle reasons to their coded sentence", () => {
    // REGRESSION CHECK: a blocked bundle month names its cause and code.
    const source = dict as Dictionary;
    expect(messageForFlowMonthlySlotFailure(pe, "bundle_included", source)).toContain("bundle_included");
    expect(messageForFlowMonthlySlotFailure(pe, "bundle_month_review_pending", source)).toContain(
      source.bundlePricing.errors.codes.bundle_month_review_pending,
    );
  });
});
