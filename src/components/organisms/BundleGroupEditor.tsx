"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { BundleSetupFeedback } from "@/components/molecules/BundleSetupFeedback";
import { ConfirmActionModal } from "@/components/molecules/ConfirmActionModal";
import { BundleGroupForm } from "@/components/organisms/BundleGroupForm";
import { useBundleGroupEditor } from "@/hooks/useBundleGroupEditor";
import type { BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { Dictionary } from "@/types/i18n";
import type { BundlePriceGroup } from "@/types/bundlePricing";

interface BundleGroupEditorProps {
  locale: string;
  cohortId: string;
  currency: string;
  groups: BundlePriceGroup[];
  copy: Dictionary["bundlePricing"]["setup"];
  errors: BundleErrorCopy;
}

export function BundleGroupEditor({ locale, cohortId, currency, groups, copy, errors }: BundleGroupEditorProps) {
  const editor = useBundleGroupEditor({ locale, cohortId });
  const money = (amount: number) => formatMoneyLabel(amount, currency, locale);
  const form = editor.draft ? (
    <div className="w-full space-y-3">
      <BundleGroupForm
        draft={editor.draft}
        copy={copy}
        busy={editor.busy}
        onChange={editor.setDraft}
        onSave={() => void editor.save()}
        onCancel={() => editor.setDraft(null)}
      />
      <BundleSetupFeedback error={editor.error} errors={errors} />
    </div>
  ) : null;
  return (
    <section className="space-y-4">
      <h3 className="text-base font-semibold text-[var(--color-foreground)]">{copy.groupsTitle}</h3>
      <p className="text-sm text-[var(--color-muted-foreground)]">{copy.groupsLead}</p>
      <ul className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
        {groups.map((group) => (
          <li key={group.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[var(--color-foreground)]">{group.name}</p>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                {[
                  group.role === "program" ? copy.roleProgram : copy.roleAddon,
                  ...group.tiers.map((t) =>
                    fillBundleCopy(copy.tierSummary, { units: String(t.units), amount: money(t.amount) }),
                  ),
                  ...(group.addonAmount == null
                    ? []
                    : [fillBundleCopy(copy.addonSummary, { amount: money(group.addonAmount) })]),
                ].join(" · ")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => editor.startEdit(group)}>
                <Pencil className="h-4 w-4" aria-hidden />
                {copy.editGroup}
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={() => editor.setPendingDelete(group)}>
                <Trash2 className="h-4 w-4" aria-hidden />
                {copy.deleteGroup}
              </Button>
            </div>
            {editor.draft?.id === group.id ? form : null}
          </li>
        ))}
      </ul>
      {editor.draft ? (
        editor.draft.id === null ? form : null
      ) : (
        <>
          <BundleSetupFeedback error={editor.error} errors={errors} />
          <Button type="button" variant="secondary" onClick={editor.startCreate}>
            <Plus className="h-4 w-4" aria-hidden />
            {copy.addGroup}
          </Button>
        </>
      )}
      <ConfirmActionModal
        open={editor.pendingDelete != null}
        onOpenChange={(open) => {
          if (!open) editor.setPendingDelete(null);
        }}
        title={copy.deleteGroupTitle}
        description={editor.pendingDelete?.name}
        body={copy.deleteGroupBody}
        cancelLabel={copy.cancel}
        confirmLabel={copy.confirmDelete}
        confirmVariant="destructive"
        busy={editor.busy}
        onConfirm={() => void editor.confirmDelete()}
      />
    </section>
  );
}
