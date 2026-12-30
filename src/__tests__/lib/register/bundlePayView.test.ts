import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import { bundlePayLabels, bundlePayScreenLabels, bundlePayView } from "@/lib/register/bundlePayView";
import type { BundlePayPageQuote } from "@/lib/register/loadBundlePayPageQuote";

// REGRESSION CHECK: a bundle pay page never asks the family to pick another schedule.

const quote: BundlePayPageQuote = {
  kind: "bundle",
  status: "priced",
  lines: [{ sectionId: "w1", sectionName: "W1", amount: 30000, state: "priced" }],
  amountDue: 30000,
  currency: "CLP",
  classDate: null,
};

describe("bundlePayView", () => {
  it("allows payment only for a priced quote with an amount due", () => {
    expect(bundlePayView("pay", quote)).toEqual({ showPay: true, hideLead: false, showContact: false, showTotal: true });
    expect(bundlePayView("pay", { ...quote, status: "needs_review" }).showPay).toBe(false);
    expect(bundlePayView("pay", { ...quote, status: "unquoted" }).showPay).toBe(false);
    expect(bundlePayView("pay", null)).toMatchObject({ showPay: false, showContact: true });
  });

  it("hides the amount due and offers contact after a payment", () => {
    expect(bundlePayView("needs_section", quote)).toEqual({
      showPay: false,
      hideLead: false,
      showContact: true,
      showTotal: false,
    });
    expect(bundlePayView("no_fee", { ...quote, amountDue: 0 })).toMatchObject({ hideLead: true, showTotal: true });
  });

  it("builds the labels from the dictionary", () => {
    const copy = en.bundlePricing;
    expect(bundlePayLabels(copy).pricePending).toBe(copy.shared.pricePending);
    expect(bundlePayScreenLabels(copy, quote)).toMatchObject({ full: copy.pay.full, captured: copy.pay.paidPending });
    expect(bundlePayScreenLabels(copy, { ...quote, kind: "drop_in" }).captured).toBe(copy.pay.dropInPaid);
  });
});
