import { formatMoneyLabel } from "@/lib/billing/formatMoneyLabel";
import type { AdminBundleQuoteDetail } from "@/lib/dashboard/loadAdminBundleQuoteDetail";
import type { BundleLine } from "@/types/bundlePricing";
import type { Dictionary } from "@/types/i18n";

type Copy = Dictionary["bundlePricing"];

export function AdminRegistrationBundleQuoteFacts({
  locale,
  detail,
  copy,
}: {
  locale: string;
  detail: AdminBundleQuoteDetail;
  copy: Copy;
}) {
  const { summary } = detail;
  const text = copy.funnel;
  const priced = summary.status === "priced" && Boolean(summary.currency);
  const paid = detail.feeCaptured || Boolean(summary.capturedAt);
  const money = (amount: number) => formatMoneyLabel(amount, summary.currency, locale);
  const status =
    detail.registrationStatus === "enrolled"
      ? text.statusEnrolled
      : paid
        ? text.statusPaid
        : summary.status === "priced"
          ? text.statusPriced
          : summary.status === "needs_review"
            ? text.statusReview
            : text.statusUnquoted;
  const names = new Map(detail.sections.map((section) => [section.id, section.name]));
  const lines: Pick<BundleLine, "sectionId" | "sectionName" | "amount" | "state">[] =
    summary.lines.length > 0
      ? summary.lines
      : summary.sectionIds.flatMap((sectionId) => {
          const sectionName = names.get(sectionId);
          return sectionName ? [{ sectionId, sectionName, amount: 0, state: "needs_review" as const }] : [];
        });
  const notes = summary.notes?.trim();
  return (
    <div className="flex flex-col gap-3 text-sm text-[var(--color-foreground)]">
      <div>
        <h3 className="font-semibold">{text.title}</h3>
        <p className="text-[var(--color-muted-foreground)]">{status}</p>
      </div>
      {lines.length > 0 ? (
        <ul aria-label={text.sections} className="divide-y divide-[var(--color-border)]">
          {lines.map((line) => (
            <li key={line.sectionId} className="flex justify-between gap-3 py-1.5">
              <span>{line.sectionName}</span>
              <span className="shrink-0 tabular-nums">
                {line.state === "included" ? copy.shared.included : priced ? money(line.amount) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {summary.reasons.length > 0 && !paid ? (
        <div>
          <p className="font-medium">{text.reasons}</p>
          <ul className="list-disc pl-5">
            {summary.reasons.map((reason) => (
              <li key={reason}>{copy.shared.reasons[reason]}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {notes ? (
        <div>
          <p className="font-medium">{text.notes}</p>
          <p className="whitespace-pre-line break-words">{notes}</p>
        </div>
      ) : null}
      {priced ? (
        <dl className="flex flex-col gap-1 border-t border-[var(--color-border)] pt-2">
          <div className="flex justify-between gap-3">
            <dt>{copy.shared.monthlyTotal}</dt>
            <dd className="tabular-nums">{money(summary.monthlyTotal)}</dd>
          </div>
          <div className="flex justify-between gap-3 font-semibold">
            <dt>{paid ? text.amountPaid : copy.shared.amountDue}</dt>
            <dd className="tabular-nums">{money(summary.amountDue)}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
