"use client";

import { Save } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { useBundlePlanSettings } from "@/hooks/useBundlePlanSettings";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { Dictionary } from "@/types/i18n";
import type { BundlePlan } from "@/types/bundlePricing";

type SetupCopy = Dictionary["bundlePricing"]["setup"];

export function BundlePlanSettingsForm({
  locale,
  cohortId,
  plan,
  copy,
  errors,
}: {
  locale: string;
  cohortId: string;
  plan: BundlePlan;
  copy: SetupCopy;
  errors: BundleErrorCopy;
}) {
  const form = useBundlePlanSettings({ locale, cohortId, plan });
  return (
    <section className="space-y-4">
      {!plan.isActive ? (
        <p role="status" className="text-sm text-[var(--color-foreground)]">
          {copy.inactiveNote}
        </p>
      ) : null}
      <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-foreground)]">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => form.setIsActive(e.target.checked)}
        />
        {copy.activeLabel}
      </label>
      <div>
        <Label htmlFor="bundle-drop-in-amount">{copy.dropInAmount}</Label>
        <Input
          id="bundle-drop-in-amount"
          type="number"
          min={0}
          step="any"
          value={form.dropInAmount}
          onChange={(e) => form.setDropInAmount(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">{copy.dropInAmountHint}</p>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-foreground)]">
        <input
          type="checkbox"
          checked={form.allowDiscountRequest}
          onChange={(e) => form.setAllowDiscountRequest(e.target.checked)}
        />
        {copy.allowDiscount}
      </label>
      <BundleSetupFeedback error={form.error} errors={errors} savedLabel={form.saved ? copy.saved : null} />
      <Button type="button" onClick={() => void form.save()} isLoading={form.busy}>
        <Save className="h-4 w-4" aria-hidden />
        {copy.savePlan}
      </Button>
    </section>
  );
}
