import { formatBundleDate, formatBundleMonth } from "@/lib/billing/bundlePricing/formatBundleDate";
import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import { bundleQuoteAwaitsPrice, type BundlePayLabels } from "@/lib/register/bundlePayView";
import type { BundlePayPageQuote } from "@/lib/register/loadBundlePayPageQuote";

export function RegistrationMatriculaPayBundleQuote({
  locale,
  quote,
  labels,
  showTotal = true,
}: {
  locale: string;
  quote: BundlePayPageQuote;
  labels: BundlePayLabels;
  showTotal?: boolean;
}) {
  const review = bundleQuoteAwaitsPrice(quote);
  const money = (amount: number) => formatMoneyLabel(amount, quote.currency, locale);
  const period = quote.period && quote.period.month > 0 ? formatBundleMonth(quote.period, locale) : null;
  return (
    <div className="mt-6 space-y-3">
      <p className="font-medium">{labels.linesTitle}</p>
      <ul className="divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
        {quote.lines.map((line) => (
          <li key={line.sectionId} className="flex justify-between gap-3 py-2 text-sm">
            <span>{line.sectionName}</span>
            <span className="text-end">
              {line.state === "included"
                ? labels.included
                : review || line.state === "needs_review"
                  ? labels.pricePending
                  : money(line.amount)}
            </span>
          </li>
        ))}
      </ul>
      {quote.classDate ? (
        <p className="text-sm">{labels.dropInDate.replace("{date}", formatBundleDate(quote.classDate, locale))}</p>
      ) : period ? (
        <p className="text-sm first-letter:uppercase">{period}</p>
      ) : null}
      {review ? (
        <p className="text-sm" role="status">
          {labels.review}
        </p>
      ) : !showTotal ? null : quote.amountDue > 0 ? (
        <div>
          <p className="text-sm">{labels.amountDue}</p>
          <p className="text-3xl font-semibold">{money(quote.amountDue)}</p>
        </div>
      ) : (
        <p className="text-sm" role="status">
          {labels.nothingDue}
        </p>
      )}
    </div>
  );
}
