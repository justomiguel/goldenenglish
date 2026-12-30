"use client";

import { Save } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Label } from "@/components/atoms/Label";
import { BundleSectionChecklist } from "@/components/molecules/BundleSectionChecklist";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { useBundleInclusions } from "@/hooks/useBundleInclusions";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import type { Dictionary } from "@/types/i18n";
import type { BundleSection } from "@/types/bundlePricing";

interface BundleInclusionsFormProps {
  locale: string;
  cohortId: string;
  sections: BundleSection[];
  copy: Dictionary["bundlePricing"]["setup"];
  errors: BundleErrorCopy;
}

export function BundleInclusionsForm({ locale, cohortId, sections, copy, errors }: BundleInclusionsFormProps) {
  const form = useBundleInclusions({ locale, cohortId, sections });
  if (sections.length < 2) return null;
  const nameById = new Map(sections.map((s) => [s.id, s.name]));
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const current = sections.filter((s) => s.includedSectionIds.length > 0);
  return (
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--color-foreground)]">{copy.inclusionsTitle}</h3>
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.inclusionsLead}</p>
      {current.length > 0 ? (
        <ul className="space-y-1 text-sm font-medium text-[var(--color-foreground)]">
          {current.map((s) => (
            <li key={s.id}>
              {fillBundleCopy(copy.includesSummary, {
                name: s.name,
                list: list.format(s.includedSectionIds.flatMap((id) => nameById.get(id) ?? [])),
              })}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="max-w-md">
        <Label htmlFor="bundle-inclusion-section">{copy.colSection}</Label>
        <select
          id="bundle-inclusion-section"
          className="min-h-11 w-full rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-3 text-sm"
          value={form.sectionId}
          onChange={(e) => form.selectSection(e.target.value)}
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.name}
            </option>
          ))}
        </select>
      </div>
      <BundleSectionChecklist
        sections={sections.filter((s) => s.id !== form.sectionId)}
        selected={form.includedIds}
        onToggle={form.toggle}
      />
      <BundleSetupFeedback error={form.error} errors={errors} savedLabel={form.saved ? copy.saved : null} />
      <Button type="button" onClick={() => void form.save()} isLoading={form.busy}>
        <Save className="h-4 w-4" aria-hidden />
        {copy.saveInclusions}
      </Button>
    </section>
  );
}
