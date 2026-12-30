import type { SupabaseClient } from "@supabase/supabase-js";
import { findBundleRegistration } from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { loadBundlePlan } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { loadBundleQuote } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { bundleDbFail } from "@/lib/billing/bundlePricing/server/bundleDb";
import type { BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import {
  bundleSummaryFromQuote,
  bundleSummaryFromSnapshot,
  type RegistrationBundleSummary,
} from "@/lib/register/registrationBundleSummary";
import { registrationFeeFamilyClaim } from "@/lib/register/registrationFeeFamilyClaim";
import { requestedRegistrationSectionIds } from "@/lib/register/requestedRegistrationSectionIds";

export type AdminBundleQuoteSection = { id: string; name: string };

export type AdminBundleQuoteDetail = {
  summary: RegistrationBundleSummary;
  sections: AdminBundleQuoteSection[];
  feeCaptured: boolean;
  registrationStatus: string;
  receiptPending?: boolean;
  cashClaimed?: boolean;
};

type LeadRow = {
  status?: string;
  fee_captured?: boolean;
  fee_snapshot?: unknown;
  intake_state?: string | null;
  preferred_section_id?: string | null;
  additional_section_ids?: string[] | null;
};

export async function loadAdminBundleQuoteDetail(
  admin: SupabaseClient,
  registrationId: string,
): Promise<{ ok: true; detail: AdminBundleQuoteDetail } | BundleFailure> {
  const marker = await findBundleRegistration(admin, registrationId);
  if (!marker || marker.kind !== "bundle") {
    return { ok: false, code: "bundle_quote_missing" };
  }
  try {
    const [quote, plan, lead] = await Promise.all([
      loadBundleQuote(admin, registrationId),
      loadBundlePlan(admin),
      admin
        .from("registrations")
        .select("status, fee_captured, fee_snapshot, intake_state, preferred_section_id, additional_section_ids")
        .eq("id", registrationId)
        .maybeSingle(),
    ]);
    if (lead.error) throw lead.error;
    const row = lead.data as LeadRow | null;
    if (!row) return { ok: false, code: "bundle_quote_missing" };
    let summary = quote
      ? bundleSummaryFromQuote(quote)
      : bundleSummaryFromSnapshot(row.fee_snapshot, plan?.currency ?? "");
    if (!summary) return { ok: false, code: "bundle_quote_missing" };
    if (!quote && summary.sectionIds.length === 0) {
      // A lead without a quote keeps its selection only on the registration.
      const sectionIds = requestedRegistrationSectionIds({
        preferred_section_id: row.preferred_section_id ?? null,
        additionalSectionIds: row.additional_section_ids,
      });
      summary = { ...summary, sectionIds };
    }
    const sections = (plan?.sections ?? [])
      .filter((section) => !section.archived)
      .map((section) => ({ id: section.id, name: section.name }));
    return {
      ok: true,
      detail: {
        summary,
        sections,
        feeCaptured: row.fee_captured === true,
        registrationStatus: String(row.status ?? ""),
        receiptPending: row.intake_state === "receipt_pending",
        cashClaimed: registrationFeeFamilyClaim(row.fee_snapshot) === "cash",
      },
    };
  } catch (err) {
    return bundleDbFail("bundle.loadQuoteDetail", err, "bundle_quote_unavailable", { registrationId });
  }
}
