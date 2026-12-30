import type { BundlePayPageQuote } from "@/lib/register/loadBundlePayPageQuote";
import type { RegistrationPayPageKind } from "@/lib/register/registrationPayPageKind";
import type { Dictionary } from "@/types/i18n";

export type BundlePayLabels = {
  linesTitle: string;
  included: string;
  pricePending: string;
  amountDue: string;
  review: string;
  nothingDue: string;
  dropInDate: string;
};

export function bundlePayLabels(copy: Dictionary["bundlePricing"]): BundlePayLabels {
  const { linesTitle, review, nothingDue, dropInDate } = copy.pay;
  const { included, pricePending, amountDue } = copy.shared;
  return { linesTitle, included, pricePending, amountDue, review, nothingDue, dropInDate };
}

/** Replaces the screen sentences that ask the family to pick another schedule. */
export function bundlePayScreenLabels(copy: Dictionary["bundlePricing"], quote: BundlePayPageQuote) {
  const paid = quote.kind === "drop_in" ? copy.pay.dropInPaid : copy.pay.paidPending;
  return {
    full: copy.pay.full,
    needsSection: paid,
    captured: paid,
    capturedFull: paid,
  };
}

export function bundleQuoteAwaitsPrice(quote: BundlePayPageQuote): boolean {
  return quote.status !== "priced";
}

/** Decides what a bundle pay page shows. Families cannot switch sections there. */
export function bundlePayView(kind: RegistrationPayPageKind, quote: BundlePayPageQuote | null) {
  const payable = Boolean(quote && !bundleQuoteAwaitsPrice(quote) && quote.amountDue > 0);
  const showPay = kind === "pay" && payable;
  return {
    showPay,
    // The quote block explains a missing price or a zero amount.
    hideLead: kind === "no_fee" && Boolean(quote),
    showContact: !showPay && kind !== "receipt_pending" && kind !== "cash_claimed",
    showTotal: showPay || kind === "no_fee" || kind === "receipt_pending" || kind === "cash_claimed",
  };
}
