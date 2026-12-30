"use client";

import { useOptionalBundleMonthLabels } from "@/components/billing/BundleMonthLabels";
import { bundleMonthHint, bundleMonthStatusLabel } from "@/lib/billing/bundleMonthStatusLabels";
import { SECTION_COLLECTIONS_MONTH_STATUS_ICONS } from "@/lib/billing/sectionCollectionsMonthStatusIcons";
import type { StudentMonthlyPaymentCellStatus } from "@/types/studentMonthlyPayments";

interface BundleMonthNoticeProps {
  status: StudentMonthlyPaymentCellStatus;
  fallback: string;
}

export function BundleMonthNotice({ status, fallback }: BundleMonthNoticeProps) {
  const labels = useOptionalBundleMonthLabels();
  const Icon = SECTION_COLLECTIONS_MONTH_STATUS_ICONS[status];
  return (
    <div className="mt-4 flex items-start gap-3 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-3 text-sm text-[var(--color-foreground)]">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>
        <p className="font-semibold">{bundleMonthStatusLabel(status, labels) ?? fallback}</p>
        {labels ? <p className="mt-1 leading-relaxed">{bundleMonthHint(status, labels)}</p> : null}
      </div>
    </div>
  );
}
