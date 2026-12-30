"use client";

import { Save } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { useBundleSectionAssign } from "@/hooks/useBundleSectionAssign";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { Dictionary } from "@/types/i18n";
import type { BundlePriceGroup, BundleSection } from "@/types/bundlePricing";

type SetupCopy = Dictionary["bundlePricing"]["setup"];

export function BundleSectionAssignForm({
  locale,
  cohortId,
  sections,
  groups,
  copy,
  errors,
}: {
  locale: string;
  cohortId: string;
  sections: BundleSection[];
  groups: BundlePriceGroup[];
  copy: SetupCopy;
  errors: BundleErrorCopy;
}) {
  const form = useBundleSectionAssign({ locale, cohortId, sections });
  const nameById = new Map(sections.map((s) => [s.id, s.name]));
  return (
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--color-foreground)]">{copy.sectionsTitle}</h3>
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.sectionsLead}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-muted-foreground)]">
              <th className="py-2 pr-3 font-medium">{copy.colSection}</th>
              <th className="py-2 pr-3 font-medium">{copy.assignGroup}</th>
              <th className="py-2 font-medium">{copy.dropInOn}</th>
            </tr>
          </thead>
          <tbody>
            {form.rows.map((row) => (
              <tr key={row.sectionId} className="border-b border-[var(--color-border)]">
                <td className="py-2 pr-3">{nameById.get(row.sectionId)}</td>
                <td className="py-2 pr-3">
                  <select
                    aria-label={fillBundleCopy(copy.fieldFor, { field: copy.assignGroup, name: nameById.get(row.sectionId) ?? "" })}
                    className="min-h-11 rounded-[var(--layout-border-radius)] border border-[var(--color-border)] bg-[var(--color-background)] px-2"
                    value={row.groupId ?? ""}
                    onChange={(e) =>
                      form.patch(row.sectionId, { groupId: e.target.value || null })
                    }
                  >
                    <option value="">{copy.noGroup}</option>
                    {groups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="py-2">
                  <input
                    type="checkbox"
                    aria-label={fillBundleCopy(copy.fieldFor, { field: copy.dropInOn, name: nameById.get(row.sectionId) ?? "" })}
                    checked={row.dropInEnabled}
                    onChange={(e) => form.patch(row.sectionId, { dropInEnabled: e.target.checked })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <BundleSetupFeedback error={form.error} errors={errors} savedLabel={form.saved ? copy.saved : null} />
      <Button type="button" onClick={() => void form.save()} isLoading={form.busy}>
        <Save className="h-4 w-4" aria-hidden />
        {copy.saveSections}
      </Button>
    </section>
  );
}
