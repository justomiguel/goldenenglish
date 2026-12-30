import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import type {
  BundleLine,
  BundleQuote,
  BundleQuoteKind,
  BundleQuoteStatus,
  BundleReviewReason,
} from "@/types/bundlePricing";

/** Serializable quote facts attached to an admin inbox row. */
export type RegistrationBundleSummary = {
  kind: BundleQuoteKind;
  status: BundleQuoteStatus;
  monthlyTotal: number;
  amountDue: number;
  currency: string;
  reasons: BundleReviewReason[];
  notes: string | null;
  sectionIds: string[];
  lines: BundleLine[];
  agreedTotal: number | null;
  capturedAt: string | null;
  year: number;
  month: number;
};

export function registrationIsDropIn(intent: string | null | undefined): boolean {
  return intent === "drop_in";
}

export function registrationIsBundleLead(row: {
  intent?: string | null;
  bundleSummary?: RegistrationBundleSummary | null;
  feeSnapshot?: unknown;
}): boolean {
  if (registrationIsDropIn(row.intent)) return false;
  if (row.bundleSummary?.kind === "bundle") return true;
  return readBundleMarker(row.feeSnapshot)?.kind === "bundle";
}

export function bundleSummaryFromSnapshot(
  snapshot: unknown,
  currency = "",
): RegistrationBundleSummary | null {
  const marker = readBundleMarker(snapshot);
  if (!marker || marker.kind !== "bundle") return null;
  const monthlyTotal = marker.lines.reduce((sum, line) => sum + line.amount, 0);
  return {
    kind: "bundle",
    status: marker.status,
    monthlyTotal,
    amountDue: monthlyTotal,
    currency,
    reasons: [],
    notes: null,
    sectionIds: marker.lines.map((line) => line.sectionId),
    lines: marker.lines,
    agreedTotal: null,
    capturedAt: null,
    year: marker.year,
    month: marker.month,
  };
}

export function bundleLeadCharges(summary: RegistrationBundleSummary | null | undefined): boolean {
  return summary?.kind === "bundle";
}

export function bundleSummaryFromQuote(quote: BundleQuote): RegistrationBundleSummary {
  const { status, monthlyTotal, amountDue, currency, reasons, notes } = quote;
  const { sectionIds, lines, agreedTotal, capturedAt, year, month } = quote;
  return {
    kind: "bundle",
    status, monthlyTotal, amountDue, currency, reasons, notes,
    sectionIds, lines, agreedTotal, capturedAt, year, month,
  };
}
