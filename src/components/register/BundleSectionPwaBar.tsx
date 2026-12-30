"use client";

import { ChevronUp } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import type { BundlePickerPreview } from "@/lib/billing/bundlePricing/bundlePickerPreview";
import type { BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";

interface BundleSectionPwaBarProps {
  locale: string;
  copy: BundleRegisterCopy;
  preview: BundlePickerPreview;
  count: number;
  onOpenDetails: () => void;
}

export function BundleSectionPwaBar({ locale, copy, preview, count, onOpenDetails }: BundleSectionPwaBarProps) {
  const { picker, shared } = copy;
  const total =
    preview.kind === "quote"
      ? preview.quote.status === "priced"
        ? formatMoneyLabel(preview.quote.amountDue, preview.quote.currency, locale)
        : shared.pricePending
      : preview.kind === "drop_in_pending"
        ? picker.dropInPickDate
        : preview.kind === "empty"
          ? picker.empty
          : null;
  return (
    <div className="bundle-picker-bar sticky z-20 flex items-center justify-between gap-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 shadow-[var(--shadow-card)]">
      <div className="min-w-0" aria-live="polite">
        {count > 0 ? (
          <p className="text-sm text-[var(--color-muted-foreground)]">
            {count === 1 ? picker.selectedOne : fillBundleCopy(picker.selectedMany, { count: String(count) })}
          </p>
        ) : null}
        {total ? <p className="text-base font-semibold tabular-nums">{total}</p> : null}
      </div>
      {count > 0 ? (
        <Button type="button" variant="ghost" className="min-h-11 shrink-0" onClick={onOpenDetails}>
          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden />
          {picker.detailsCta}
        </Button>
      ) : null}
    </div>
  );
}
