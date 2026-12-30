import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { requoteBundleRegistration } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { sendBundlePayMail } from "@/lib/billing/bundlePricing/server/sendBundlePayMail";
import type { BundleQuote } from "@/types/bundlePricing";

/** Requotes the full section set. Captured quotes stay unchanged. */
export async function requoteBundlePaySections(input: {
  admin: SupabaseClient;
  registrationId: string;
  sectionIds?: string[];
  locale: string;
  mail?: boolean;
}): Promise<{ ok: true; quote: BundleQuote; changed: boolean } | BundleFailure> {
  const fresh = await requoteBundleRegistration(
    input.admin,
    input.registrationId,
    input.sectionIds ? { sectionIds: input.sectionIds } : {},
  );
  if (!fresh.ok) return fresh;
  if (
    input.mail &&
    fresh.quote.status === "priced" &&
    fresh.quote.amountDue > 0 &&
    !fresh.quote.capturedAt
  ) {
    const mailed = await sendBundlePayMail({
      admin: input.admin,
      registrationId: input.registrationId,
      locale: input.locale,
    });
    if (!mailed.ok) return mailed;
  }
  return fresh;
}
