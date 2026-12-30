"use client";

import { useState } from "react";
import { BundleSectionChecklist } from "@/components/molecules/BundleSectionChecklist";
import { previewBundlePrice } from "@/lib/billing/bundlePricing/previewBundlePrice";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { Dictionary } from "@/types/i18n";
import type { BundlePlan } from "@/types/bundlePricing";

interface BundlePricePreviewProps {
  locale: string;
  plan: BundlePlan;
  copy: Dictionary["bundlePricing"]["setup"];
  shared: Dictionary["bundlePricing"]["shared"];
}

export function BundlePricePreview({ locale, plan, copy, shared }: BundlePricePreviewProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const result = previewBundlePrice(plan, selected);
  const money = (amount: number) => formatMoneyLabel(amount, plan.currency, locale);
  return (
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--color-foreground)]">{copy.previewTitle}</h3>
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.previewLead}</p>
      <BundleSectionChecklist
        sections={plan.sections.filter((s) => !s.archived)}
        selected={selected}
        onToggle={(id) =>
          setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
        }
      />
      <div aria-live="polite" className="space-y-1 text-sm text-[var(--color-foreground)]">
        {!result ? (
          <p className="text-[var(--color-muted-foreground)]">{copy.previewEmpty}</p>
        ) : result.status === "needs_review" ? (
          <>
            <p className="font-semibold">{copy.previewReview}</p>
            {result.reasons.map((reason) => (
              <p key={reason}>{shared.reasons[reason]}</p>
            ))}
          </>
        ) : (
          <>
            <ul className="text-[var(--color-muted-foreground)]">
              {result.lines.map((line) => (
                <li key={line.sectionId}>
                  {line.sectionName}: {line.state === "included" ? shared.included : money(line.amount)}
                </li>
              ))}
            </ul>
            <p className="font-semibold">
              {shared.monthlyTotal}: {money(result.total)}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
