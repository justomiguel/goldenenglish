import type { SupabaseClient } from "@supabase/supabase-js";
import type { BundleQuoteDraft } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type { BundleErrorCode, BundleFailure } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { BundleFormInput } from "@/lib/billing/bundlePricing/bundleFormInput";
import { bundleQuoteToRow, buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import {
  BundleDbFailure,
  bundleDbFail,
  bundleFail,
  bundleRows,
} from "@/lib/billing/bundlePricing/server/bundleDb";
import { quoteBundleRequest } from "@/lib/billing/bundlePricing/server/bundleQuoteStore";
import { bundleQuoteIsPrivate, bundleQuoteLabel, findBundleFamilyMailbox } from "@/lib/billing/bundlePricing/server/sendBundlePayMail";
import { findBundlePlanRef, loadBundlePlan } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { generateRegistrationPayToken } from "@/lib/register/generateRegistrationPayToken";
import type { RegisterActionState } from "@/lib/register/registerActionState";
import { buildMatriculaPayPath } from "@/lib/site/publicSharePaths";
import type { Dictionary } from "@/types/i18n";

export type BundleSubmit = {
  admin: SupabaseClient;
  quote: BundleQuoteDraft;
  dict: Dictionary;
  locale: string;
  /** False when the amount reflects enrollments that the visitor must not see. */
  revealPayLink: boolean;
  /** Mailbox on file. Used when the pay link is private. */
  familyEmail: string | null;
};

export type BundleSubmitContext = {
  locale: string;
  dict?: Dictionary;
  form?: BundleFormInput;
  studentId?: string | null;
  trial?: boolean;
  /** Ids that the client sent, before the public filter. */
  requestedIds?: string[];
};

export async function bundleSubmitFailure(dict: Dictionary, code: BundleErrorCode) {
  return { ok: false as const, code, message: bundleFailureMessage(code, dict.bundlePricing.errors) };
}

/** Returns null when the request does not touch the cohort with the plan. */
export async function prepareBundleSubmit(
  admin: SupabaseClient,
  sectionIds: string[],
  ctx: BundleSubmitContext,
): Promise<{ ok: true; quote: BundleQuoteDraft; revealPayLink: boolean; familyEmail?: string | null } | BundleFailure | null> {
  const scope = "bundle.submit";
  const found = await findBundlePlanRef(admin);
  if (found.kind === "error") {
    // Without the picker, the database guard still blocks an unquoted lead.
    return ctx.form ? bundleDbFail(scope, new BundleDbFailure(found.error), "bundle_quote_unavailable") : null;
  }
  if (found.kind === "none" || !found.ref.isActive) {
    return ctx.form ? bundleFail(scope, "bundle_not_available") : null;
  }
  try {
    const inside = sectionIds.length
      ? await bundleRows(
          admin.from("academic_sections").select("id").eq("cohort_id", found.ref.cohortId).in("id", sectionIds),
        )
      : [];
    if (inside.length === 0) {
      if (!ctx.form) return null;
      return bundleFail(scope, sectionIds.length ? "bundle_section_unavailable" : "bundle_no_sections");
    }
    if (ctx.trial) return bundleFail(scope, "bundle_not_available");
    if (ctx.requestedIds?.some((id) => !sectionIds.includes(id))) {
      return bundleFail(scope, "bundle_section_unavailable");
    }
    const plan = await loadBundlePlan(admin);
    if (!plan) return bundleFail(scope, "bundle_not_available");
    const result = await quoteBundleRequest(admin, plan, { ...ctx.form, sectionIds }, ctx.studentId ?? null);
    if (!result.ok) return bundleFail(scope, result.code);
    const { quote } = result;
    if (!ctx.studentId || !bundleQuoteIsPrivate(quote)) return { ok: true, quote, revealPayLink: true };
    const familyEmail = await findBundleFamilyMailbox(ctx.studentId);
    return { ok: true, quote, revealPayLink: false, familyEmail };
  } catch (err) {
    return bundleDbFail(scope, err, "bundle_quote_unavailable");
  }
}

export async function startBundleSubmit(admin: SupabaseClient, sectionIds: string[], ctx: BundleSubmitContext) {
  const prepared = await prepareBundleSubmit(admin, sectionIds, ctx);
  if (!prepared) return null;
  const dict = ctx.dict ?? (await getDictionary(ctx.locale));
  if (!prepared.ok) return bundleSubmitFailure(dict, prepared.code);
  const { quote, revealPayLink, familyEmail = null } = prepared;
  const bundle: BundleSubmit = { admin, quote, dict, locale: ctx.locale, revealPayLink, familyEmail };
  return {
    ok: true as const,
    bundle,
    fields: {
      pay_token: generateRegistrationPayToken(),
      fee_snapshot: buildBundleSnapshot(quote, new Date().toISOString()),
      intake_state: quote.amountDue > 0 ? ("awaiting_fee" as const) : ("none" as const),
      fee_captured: false as const,
    },
  };
}

export const bundleSectionLabel = bundleQuoteLabel;

export async function insertBundleRegistration(bundle: BundleSubmit, row: Record<string, unknown>) {
  const { error } = await bundle.admin.rpc("bundle_create_registration", {
    p_registration: row,
    p_quote: bundleQuoteToRow(bundle.quote),
  });
  if (!error || error.code === "23505") return { error };
  const failure = await bundleDbFail("bundle.insert", new BundleDbFailure(error), "bundle_save_failed");
  return { error, failure: await bundleSubmitFailure(bundle.dict, failure.code) };
}

export function bundleSubmitSuccess(bundle: BundleSubmit, payToken: string): RegisterActionState {
  const { quote, dict, locale } = bundle;
  const copy = dict.bundlePricing.submit;
  if (!bundle.revealPayLink) return { ok: true, message: copy.payByEmail };
  if (quote.status === "needs_review") return { ok: true, message: copy.review };
  if (quote.amountDue <= 0) return { ok: true, message: copy.nothingDue };
  return { ok: true, payPath: buildMatriculaPayPath(locale, quote.lines[0].sectionName, payToken) };
}
