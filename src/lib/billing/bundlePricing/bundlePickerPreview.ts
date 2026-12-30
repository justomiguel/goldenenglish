import { buildBundleQuote, type BundleQuoteDraft } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildDropInQuote } from "@/lib/billing/bundlePricing/dropInQuote";
import { evaluateBundlePrice } from "@/lib/billing/bundlePricing/evaluateBundlePrice";
import type { BundleAppliedRule, BundlePlan } from "@/types/bundlePricing";

export type BundlePickerMode = "monthly" | "drop_in";

export type BundlePickerPreview =
  | { kind: "empty" }
  | { kind: "drop_in_pending" }
  | { kind: "quote"; quote: BundleQuoteDraft; rules: BundleAppliedRule[] }
  | { kind: "error"; code: string };

export function previewBundlePicker(input: {
  plan: BundlePlan;
  today: string;
  sectionIds: string[];
  mode: BundlePickerMode;
  classDate?: string | null;
  discountRequested?: boolean;
}): BundlePickerPreview {
  const { plan, today, sectionIds } = input;
  if (sectionIds.length === 0) return { kind: "empty" };
  if (input.mode === "drop_in") {
    if (!input.classDate) return { kind: "drop_in_pending" };
    const result = buildDropInQuote({ plan, sectionId: sectionIds[0], classDate: input.classDate, today });
    return result.ok ? { kind: "quote", quote: result.quote, rules: [] } : { kind: "error", code: result.code };
  }
  // The form field requires notes. The preview shows the review state at once.
  const result = buildBundleQuote({
    plan,
    sectionIds,
    today,
    discountRequested: input.discountRequested,
    notes: input.discountRequested ? "-" : null,
  });
  if (!result.ok) return { kind: "error", code: result.code };
  const rules = result.quote.status === "priced" ? evaluateBundlePrice({ plan, sectionIds }).rules : [];
  return { kind: "quote", quote: result.quote, rules };
}
