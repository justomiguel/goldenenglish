import {
  limitBundlePlanToOffered,
  type BundleRegisterContact,
  type BundleRegisterFormContext,
} from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { offeredPlanSectionIds } from "@/lib/billing/bundlePricing/bundlePickerSelection";
import { bundleToday } from "@/lib/billing/bundlePricing/server/bundleDb";
import { loadBundlePlan } from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { getBrandForRequest } from "@/lib/brand/server";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { logServerException } from "@/lib/logging/serverActionLog";
import { createAdminClient } from "@/lib/supabase/admin";

async function readContact(): Promise<BundleRegisterContact> {
  try {
    const brand = await getBrandForRequest();
    return { email: brand.contactEmail?.trim() ?? "", phone: brand.contactPhone?.trim() ?? "" };
  } catch (err) {
    logServerException("bundlePricing.registerContact", err);
    return { email: "", phone: "" };
  }
}

/** Returns null when the form offers no section of an active plan. */
export async function loadBundleRegisterFormContext(input: {
  locale: string;
  offeredSectionIds: string[];
}): Promise<BundleRegisterFormContext | null> {
  if (input.offeredSectionIds.length === 0) return null;
  try {
    const admin = await createAdminClient();
    const plan = await loadBundlePlan(admin);
    if (!plan?.isActive) return null;
    const offered = offeredPlanSectionIds(plan, input.offeredSectionIds);
    if (offered.length === 0) return null;
    const [dict, today, contact] = await Promise.all([
      getDictionary(input.locale),
      bundleToday(),
      readContact(),
    ]);
    const { picker, shared, errors } = dict.bundlePricing;
    return {
      plan: limitBundlePlanToOffered(plan, offered),
      today,
      copy: { picker, shared, errors },
      contact,
      offeredPlanSectionIds: offered,
    };
  } catch (err) {
    logServerException("bundlePricing.registerContext", err);
    return null;
  }
}
