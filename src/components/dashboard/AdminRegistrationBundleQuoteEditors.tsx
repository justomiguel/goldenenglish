"use client";

import { useId, type ReactNode } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import type { AdminBundleQuoteSection } from "@/lib/dashboard/loadAdminBundleQuoteDetail";
import type { BundleQuoteStatus } from "@/types/bundlePricing";
import type { Dictionary } from "@/types/i18n";

type Copy = Dictionary["bundlePricing"]["funnel"];

function fold(title: string, open: boolean, body: ReactNode) {
  if (open) return body;
  return (
    <details className="border-t border-[var(--color-border)]">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-[var(--color-foreground)]">
        {title}
      </summary>
      <div className="pb-2">{body}</div>
    </details>
  );
}

export function AdminRegistrationBundleQuoteEditors({
  copy,
  status,
  disabled,
  agreedTotal,
  onAgreedTotal,
  onSaveTotal,
  sections,
  sectionIds,
  onToggleSection,
  onSaveSections,
}: {
  copy: Copy;
  status: BundleQuoteStatus;
  disabled: boolean;
  agreedTotal: string;
  onAgreedTotal: (value: string) => void;
  onSaveTotal: () => void;
  sections: AdminBundleQuoteSection[];
  sectionIds: string[];
  onToggleSection: (id: string) => void;
  onSaveSections: () => void;
}) {
  const totalId = useId();
  const totalEditor = fold(
    copy.editTotal,
    status === "needs_review",
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-[var(--color-foreground)]" htmlFor={totalId}>
        {copy.agreedTotal}
      </label>
      <Input
        id={totalId}
        type="number"
        min={0}
        inputMode="decimal"
        value={agreedTotal}
        disabled={disabled}
        onChange={(event) => onAgreedTotal(event.target.value)}
      />
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.agreedTotalHint}</p>
      <Button type="button" variant="primary" className="min-h-11 w-full" disabled={disabled} onClick={onSaveTotal}>
        <Save className="h-4 w-4" aria-hidden />
        {copy.saveAgreedTotal}
      </Button>
    </div>,
  );
  const sectionsEditor = fold(
    copy.editSections,
    status === "unquoted",
    <div className="flex flex-col gap-2">
      <ul aria-label={copy.editSections} className="max-h-72 overflow-y-auto">
        {sections.map((section) => (
          <li key={section.id}>
            <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-foreground)]">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={sectionIds.includes(section.id)}
                disabled={disabled}
                aria-label={copy.selectSection.replaceAll("{name}", section.name)}
                onChange={() => onToggleSection(section.id)}
              />
              {section.name}
            </label>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="secondary"
        className="min-h-11 w-full"
        disabled={disabled || sectionIds.length === 0}
        onClick={onSaveSections}
      >
        <Save className="h-4 w-4" aria-hidden />
        {copy.saveSections}
      </Button>
    </div>,
  );
  return (
    <div className="flex flex-col gap-2">
      {status === "unquoted" ? sectionsEditor : totalEditor}
      {status === "unquoted" ? totalEditor : sectionsEditor}
    </div>
  );
}
