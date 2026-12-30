"use client";

import { Label } from "@/components/atoms/Label";
import { BUNDLE_NOTES_MAX } from "@/lib/billing/bundlePricing/buildBundleQuote";
import type { BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

interface BundleSectionNotesFieldsProps {
  copy: BundleRegisterCopy["picker"];
  notes: string;
  onNotesChange: (value: string) => void;
  discountRequested: boolean;
  onDiscountChange: (value: boolean) => void;
  allowDiscountRequest: boolean;
}

export function BundleSectionNotesFields({
  copy,
  notes,
  onNotesChange,
  discountRequested,
  onDiscountChange,
  allowDiscountRequest,
}: BundleSectionNotesFieldsProps) {
  return (
    <div className="space-y-2">
      {allowDiscountRequest ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-[var(--color-foreground)]">
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
            checked={discountRequested}
            onChange={(e) => onDiscountChange(e.target.checked)}
          />
          {copy.discountLabel}
        </label>
      ) : null}
      <div>
        <Label htmlFor="bundle-notes" required={discountRequested}>
          {copy.notesLabel}
        </Label>
        <textarea
          id="bundle-notes"
          maxLength={BUNDLE_NOTES_MAX}
          required={discountRequested}
          aria-describedby="bundle-notes-hint"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          className="mt-1 min-h-20 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-base text-[var(--color-foreground)]"
        />
        <p id="bundle-notes-hint" className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          {discountRequested ? copy.notesRequiredHint : copy.notesHint}
        </p>
      </div>
    </div>
  );
}
