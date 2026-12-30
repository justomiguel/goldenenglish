"use client";

import { Save, Trash2 } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { Input } from "@/components/atoms/Input";
import { Label } from "@/components/atoms/Label";
import { ConfirmActionModal } from "@/components/molecules/ConfirmActionModal";
import { formatBundleMonth } from "@/lib/billing/bundlePricing/formatBundleDate";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import {
  bundleAgreementLinesDiffer,
  type StudentBundleAgreementSetView,
} from "@/lib/billing/bundlePricing/studentBundleAgreementPanel";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { Dictionary, Locale } from "@/types/i18n";

type AgreementCopy = Dictionary["bundlePricing"]["agreement"];
type SharedCopy = Dictionary["bundlePricing"]["shared"];

function lineLabel(state: StudentBundleAgreementSetView["lines"][number]["state"], amount: string, shared: SharedCopy) {
  if (state === "included") return shared.included;
  if (state === "needs_review") return shared.pricePending;
  return amount;
}

export function StudentBundleAgreementSetForm({
  locale,
  set,
  draft,
  busy,
  confirmOpen,
  copy,
  shared,
  onDraft,
  onSave,
  onAskRemove,
  onConfirmRemove,
  onCancelRemove,
}: {
  locale: Locale;
  set: StudentBundleAgreementSetView;
  draft: string;
  busy: boolean;
  confirmOpen: boolean;
  copy: AgreementCopy;
  shared: SharedCopy;
  onDraft: (value: string) => void;
  onSave: () => void;
  onAskRemove: () => void;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
}) {
  const money = (amount: number) => formatMoneyLabel(amount, set.currency, locale);
  const months = set.months.map((month) => formatBundleMonth(month, locale)).join(", ");
  const fieldId = `bundle-agreed-${set.sectionKey}`;
  const firstMonth = set.months[0] ? formatBundleMonth(set.months[0], locale) : "";

  return (
    <div className="border-t border-[var(--color-border)] pt-4">
      <p className="text-sm text-[var(--color-foreground)]">{fillBundleCopy(copy.months, { months })}</p>
      {set.reasons.length > 0 ? (
        <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">
          {`${copy.reasons}: ${set.reasons.map((reason) => shared.reasons[reason]).join(" · ")}`}
        </p>
      ) : null}
      <p className="mt-3 text-sm font-medium text-[var(--color-foreground)]">{copy.lines}</p>
      <ul className="mt-1 divide-y divide-[var(--color-border)] text-sm text-[var(--color-foreground)]">
        {set.lines.map((line) => (
          <li key={line.sectionId} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate">{line.sectionName}</span>
            <span className="shrink-0">{lineLabel(line.state, money(line.amount), shared)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-[var(--color-foreground)]">
        {`${shared.monthlyTotal}: ${set.status === "needs_review" ? shared.pricePending : money(set.total)}`}
      </p>
      {bundleAgreementLinesDiffer(set) ? (
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          {fillBundleCopy(copy.partialPaid, {
            month: firstMonth,
            stored: money(set.storedTotal),
            total: money(set.total),
          })}
        </p>
      ) : null}
      <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">
        {set.agreedTotal == null ? copy.inactive : copy.active}
      </p>
      <div className="mt-4 space-y-2">
        <Label htmlFor={fieldId}>{copy.amount}</Label>
        <Input
          id={fieldId}
          className="min-h-11 md:min-h-11"
          inputMode="decimal"
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
        />
        <p className="text-sm text-[var(--color-muted-foreground)]">{copy.hint}</p>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={onSave} isLoading={busy} disabled={busy}>
          <Save className="h-4 w-4" aria-hidden />
          {copy.save}
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="min-h-11 w-full sm:w-auto"
          onClick={onAskRemove}
          disabled={busy || set.agreedTotal == null}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          {copy.remove}
        </Button>
      </div>
      <ConfirmActionModal
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open) onCancelRemove();
        }}
        title={copy.removeTitle}
        body={copy.removeBody}
        cancelLabel={copy.cancel}
        confirmLabel={copy.remove}
        confirmVariant="destructive"
        busy={busy}
        onConfirm={onConfirmRemove}
      />
    </div>
  );
}
