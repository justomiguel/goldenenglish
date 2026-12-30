import { bundleFailureMessage } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import type { BundlePickerPreview } from "@/lib/billing/bundlePricing/bundlePickerPreview";
import type { BundleRegisterContact, BundleRegisterCopy } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import { fillBundleCopy } from "@/lib/billing/bundlePricing/fillBundleCopy";
import { formatBundleDate, formatBundleMonth } from "@/lib/billing/bundlePricing/formatBundleDate";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";

interface BundleSectionSummaryProps {
  locale: string;
  copy: BundleRegisterCopy;
  contact: BundleRegisterContact;
  preview: BundlePickerPreview;
}

const MUTED = "text-sm text-[var(--color-muted-foreground)]";
const ROW = "flex items-baseline justify-between gap-3 text-sm";
const DIVIDED = "space-y-2 border-t border-[var(--color-border)] pt-3";

export function BundleSectionSummary({ locale, copy, contact, preview }: BundleSectionSummaryProps) {
  const { picker, shared } = copy;
  if (preview.kind === "empty") return <p className={MUTED}>{picker.empty}</p>;
  if (preview.kind === "drop_in_pending") return <p className={MUTED}>{picker.dropInPickSection}</p>;
  if (preview.kind === "error") {
    return (
      <p className="border-l-2 border-[var(--color-error)] pl-3 text-sm" role="alert">
        {bundleFailureMessage(preview.code, copy.errors)}
      </p>
    );
  }
  const { quote, rules } = preview;
  const money = (amount: number) => formatMoneyLabel(amount, quote.currency, locale);
  const review = quote.status === "needs_review";
  const contactLine = [contact.email, contact.phone].filter(Boolean).join(" · ");
  return (
    <div className="space-y-3">
      <p className={MUTED}>
        {quote.classDate
          ? formatBundleDate(quote.classDate, locale)
          : fillBundleCopy(picker.month, { month: formatBundleMonth(quote, locale) })}
      </p>
      <ul className="space-y-1">
        {quote.lines.map((line) => (
          <li key={line.sectionId} className={ROW}>
            <span>{line.sectionName}</span>
            {line.state === "included" ? <span className={MUTED}>{shared.included}</span> : null}
          </li>
        ))}
      </ul>
      {rules.length > 0 ? (
        <div className={DIVIDED}>
          <p className={MUTED}>{picker.rulesTitle}</p>
          <ul className="space-y-2">
            {rules.map((rule) => (
              <li key={rule.groupId} className={ROW}>
                <span>
                  {fillBundleCopy(rule.kind === "addon" ? picker.ruleAddon : picker.ruleTier, {
                    group: rule.groupName,
                    units: String(rule.units),
                  })}
                  {rule.description ? <span className={`block ${MUTED}`}>{rule.description}</span> : null}
                </span>
                <span className="shrink-0 tabular-nums">{money(rule.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {review ? (
        <div className={DIVIDED}>
          <p className="text-sm font-semibold">{shared.pricePending}</p>
          {quote.reasons.map((reason) => (
            <p key={reason} className={MUTED}>
              {shared.reasons[reason]}
            </p>
          ))}
          <p className="text-sm">{picker.reviewLead}</p>
          {contactLine ? (
            <p className={`break-words ${MUTED}`}>{fillBundleCopy(picker.contact, { contact: contactLine })}</p>
          ) : null}
        </div>
      ) : (
        <div className={DIVIDED}>
          {quote.kind === "bundle" ? (
            <p className={ROW}>
              <span>{shared.monthlyTotal}</span> <span className="tabular-nums">{money(quote.monthlyTotal)}</span>
            </p>
          ) : null}
          <p className="flex items-baseline justify-between gap-3 font-semibold">
            <span className="text-sm">{shared.amountDue}</span>{" "}
            <span className="text-xl tabular-nums">{money(quote.amountDue)}</span>
          </p>
        </div>
      )}
    </div>
  );
}
