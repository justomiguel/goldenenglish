import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { RegistrationBundleSummary } from "@/lib/register/registrationBundleSummary";
import type { Dictionary } from "@/types/i18n";

export function AdminRegistrationPwaBundleLine({
  locale,
  summary,
  copy,
}: {
  locale: string;
  summary: RegistrationBundleSummary | null | undefined;
  copy?: Dictionary["bundlePricing"]["funnel"];
}) {
  if (!summary || summary.kind !== "bundle" || !copy) return null;
  const pending = summary.status !== "priced" || !summary.currency;
  const text = pending
    ? copy.cardReview
    : copy.cardTotal.replaceAll("{amount}", formatMoneyLabel(summary.monthlyTotal, summary.currency, locale));
  return <p className="text-sm font-medium text-[var(--color-foreground)]">{text}</p>;
}
