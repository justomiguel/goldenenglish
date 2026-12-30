"use client";

import { useOptionalBundleMonthLabels } from "@/components/billing/BundleMonthLabels";
import { bundleSectionNote } from "@/lib/billing/bundleMonthStatusLabels";
import type { StudentMonthlyPaymentSectionRow } from "@/types/studentMonthlyPayments";

interface BundleSectionNoteProps {
  row: StudentMonthlyPaymentSectionRow;
}

export function BundleSectionNote({ row }: BundleSectionNoteProps) {
  const note = bundleSectionNote(row, useOptionalBundleMonthLabels());
  if (!note) return null;
  return <span className="mt-1 block text-xs font-medium text-[var(--color-foreground)]">{note}</span>;
}
