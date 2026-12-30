import Link from "next/link";
import { Tags } from "lucide-react";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import type { SectionBundleGroup } from "@/lib/billing/bundlePricing/server/loadSectionBundleGroup";

export function AcademicSectionBundleGroupNote({
  locale,
  cohortId,
  group,
  sectionGroup,
  sectionNoGroup,
  openPricing,
}: {
  locale: string;
  cohortId: string;
  group: SectionBundleGroup;
  sectionGroup: string;
  sectionNoGroup: string;
  openPricing: string;
}) {
  const href = `/${locale}/dashboard/admin/academic/${cohortId}?tab=pricing`;
  return (
    <div className="rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-muted)]/20 p-3">
      <p className="text-sm text-[var(--color-foreground)]">
        {group.groupName ? fillBundleCopy(sectionGroup, { name: group.groupName }) : sectionNoGroup}
      </p>
      <Link
        href={href}
        className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--color-foreground)] underline underline-offset-4 hover:decoration-2"
      >
        <Tags className="h-4 w-4" aria-hidden />
        {openPricing}
      </Link>
    </div>
  );
}
