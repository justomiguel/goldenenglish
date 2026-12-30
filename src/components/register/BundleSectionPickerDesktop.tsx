"use client";

import { BundleSectionPickerBody } from "@/components/register/BundleSectionPickerBody";
import { BundleSectionSummary } from "@/components/register/BundleSectionSummary";
import type { BundleSectionPickerProps } from "@/components/register/bundleSectionPickerProps";

export function BundleSectionPickerDesktop(props: BundleSectionPickerProps) {
  const { locale, context, picker } = props;
  return (
    <div className="grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_minmax(15rem,20rem)]">
      <BundleSectionPickerBody {...props} rowClassName="min-h-11 py-2.5" />
      <aside
        aria-labelledby="bundle-summary-title"
        className="sticky top-6 max-h-[calc(100dvh-3rem)] space-y-3 overflow-y-auto rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] p-5"
      >
        <h3 id="bundle-summary-title" className="text-base font-semibold">
          {context.copy.picker.summaryTitle}
        </h3>
        <div aria-live="polite">
          <BundleSectionSummary
            locale={locale}
            copy={context.copy}
            contact={context.contact}
            preview={picker.data.preview}
          />
        </div>
      </aside>
    </div>
  );
}
