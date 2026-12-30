import type { SupabaseClient } from "@supabase/supabase-js";
import { readBundleMarker } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFail } from "@/lib/billing/bundlePricing/server/bundleDb";
import { dropInHasSeat, loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { loadRegistrationPayLeadByToken } from "@/lib/register/loadRegistrationPayLeadByToken";
import type { BundleLine, BundleQuoteKind, BundleQuoteStatus } from "@/types/bundlePricing";

export type BundlePayPageQuote = {
  kind: BundleQuoteKind;
  status: BundleQuoteStatus;
  lines: BundleLine[];
  amountDue: number;
  currency: string;
  classDate: string | null;
  /** Month that the payment covers. */
  period?: { year: number; month: number };
  /** True when an unpaid drop-in date has no free seats. */
  dropInFull?: boolean;
};

const SCOPE = "bundle.payPage";

/** Loads the authoritative quote for a bundle pay token. A missing marker is legacy. */
export async function loadBundlePayPageQuote(
  admin: SupabaseClient,
  token: string,
): Promise<BundlePayPageQuote | null> {
  const lead = await loadRegistrationPayLeadByToken(admin, token);
  const marker = lead ? readBundleMarker(lead.feeSnapshot) : null;
  if (!lead || !marker) return null;
  const meta = { registrationId: lead.id };
  const quote = await loadBundleQuote(admin, lead.id).catch(async (err) => {
    await bundleDbFail(SCOPE, err, "bundle_quote_unavailable", meta);
    return null;
  });
  const source = quote ?? { ...marker, amountDue: lead.snapshotTotal, currency: lead.snapshotCurrency };
  const { kind, status, lines, amountDue, currency, classDate, year, month } = source;
  let dropInFull = false;
  if (kind === "drop_in" && classDate && lines[0] && !lead.feeCaptured) {
    dropInFull = await dropInHasSeat(admin, lines[0].sectionId, classDate).then(
      (open) => !open,
      async (err) => {
        await bundleDbFail(SCOPE, err, "bundle_quote_unavailable", meta);
        return false;
      },
    );
  }
  return { kind, status, lines, amountDue, currency, classDate, period: { year, month }, dropInFull };
}
