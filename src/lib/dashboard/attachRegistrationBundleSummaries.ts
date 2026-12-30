import type { SupabaseClient } from "@supabase/supabase-js";
import { BUNDLE_QUOTE_COLUMNS, mapBundleQuote } from "@/lib/billing/bundlePricing/bundleRows";
import { chunkedIn } from "@/lib/supabase/chunkedIn";
import {
  bundleSummaryFromQuote,
  bundleSummaryFromSnapshot,
} from "@/lib/register/registrationBundleSummary";
import { registrationBundlePlanExists } from "@/lib/dashboard/registrationBundlePlanExists";
import type { AdminRegistrationRow } from "@/types/adminRegistration";
import type { BundleQuote } from "@/types/bundlePricing";

async function loadQuotesByRegistration(
  supabase: SupabaseClient,
  ids: string[],
): Promise<Map<string, BundleQuote>> {
  const map = new Map<string, BundleQuote>();
  if (ids.length === 0) return map;
  try {
    const rows = await chunkedIn<Record<string, unknown>>(
      supabase,
      "registration_bundle_quotes",
      "registration_id",
      ids,
      BUNDLE_QUOTE_COLUMNS,
    );
    for (const raw of rows) {
      const quote = mapBundleQuote(raw);
      if (quote.kind === "bundle") map.set(quote.registrationId, quote);
    }
  } catch {
    return map;
  }
  return map;
}

/** Attaches a serializable bundle summary. No plan keeps the rows unchanged. */
export async function attachRegistrationBundleSummaries(
  supabase: SupabaseClient,
  rows: AdminRegistrationRow[],
): Promise<AdminRegistrationRow[]> {
  const withSnapshot = rows.map((row) => {
    const summary = bundleSummaryFromSnapshot(row.feeSnapshot, row.snapshotCurrency ?? "");
    return summary ? { ...row, bundleSummary: summary } : row;
  });
  if (!(await registrationBundlePlanExists(supabase))) return withSnapshot;
  const ids = withSnapshot.flatMap((row) => (row.bundleSummary ? [row.id] : []));
  const quotes = await loadQuotesByRegistration(supabase, ids);
  if (quotes.size === 0) return withSnapshot;
  return withSnapshot.map((row) => {
    const quote = quotes.get(row.id);
    return quote ? { ...row, bundleSummary: bundleSummaryFromQuote(quote) } : row;
  });
}
