"use client";

import { Label } from "@/components/atoms/Label";
import type { BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { formatBundleDate } from "@/lib/billing/bundlePricing/formatBundleDate";

interface BundleSectionDateFieldProps {
  locale: string;
  copy: BundleRegisterCopy["picker"];
  dates: string[];
  classDate: string;
  onClassDateChange: (value: string) => void;
}

export function BundleSectionDateField({ locale, copy, dates, classDate, onClassDateChange }: BundleSectionDateFieldProps) {
  return (
    <div>
      <Label htmlFor="bundle-class-date" required>
        {copy.dropInDateLabel}
      </Label>
      <select
        id="bundle-class-date"
        required
        className="mt-1 min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-base text-[var(--color-foreground)]"
        value={classDate}
        onChange={(e) => onClassDateChange(e.target.value)}
      >
        <option value="">{copy.dropInPickDate}</option>
        {dates.map((day) => (
          <option key={day} value={day}>
            {formatBundleDate(day, locale)}
          </option>
        ))}
      </select>
    </div>
  );
}
