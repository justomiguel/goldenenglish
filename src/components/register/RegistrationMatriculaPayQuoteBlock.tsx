import { RegistrationMatriculaPayDue } from "@/components/register/RegistrationMatriculaPayDue";
import { RegistrationMatriculaPayBundleQuote } from "@/components/register/RegistrationMatriculaPayBundleQuote";
import { bundlePayView, type BundlePayLabels } from "@/lib/register/bundlePayView";
import type { RegistrationMatriculaPayLabels } from "@/components/register/RegistrationMatriculaPayScreen";
import type { BundlePayPageQuote } from "@/lib/register/loadBundlePayPageQuote";
import type { RegistrationPayContext } from "@/lib/register/parseRegistrationPayContext";
import type { RegistrationPayPageKind } from "@/lib/register/registrationPayPageKind";

export function RegistrationMatriculaPayQuoteBlock({
  locale,
  kind,
  context,
  labels,
  result,
  homeHref,
  errorLabel,
  failures,
  bundlePay,
  bundleLabels,
}: {
  locale: string;
  kind: RegistrationPayPageKind;
  context: RegistrationPayContext;
  labels: RegistrationMatriculaPayLabels;
  result?: string;
  homeHref?: string;
  errorLabel?: string;
  failures?: Partial<Record<string, string>>;
  bundlePay?: BundlePayPageQuote | null;
  bundleLabels?: BundlePayLabels;
}) {
  const leave = result === "paid" || kind === "receipt_pending" || kind === "cash_claimed";
  const due = (
    <RegistrationMatriculaPayDue
      locale={locale}
      showAmount={!bundlePay && kind === "pay"}
      total={context.snapshotTotal}
      currency={context.snapshotCurrency}
      feeSnapshot={context.feeSnapshot}
      enrollmentKind={labels.enrollmentKind}
      amountLabel={labels.amount}
      result={result}
      rejectedLabel={labels.gatewayRejected}
      pendingLabel={labels.gatewayPending}
      errorLabel={errorLabel}
      failures={failures}
      homeHref={homeHref}
      leavingLabel={labels.leaving}
      leave={leave}
    />
  );
  if (!bundlePay || !bundleLabels) return due;
  return (
    <>
      <RegistrationMatriculaPayBundleQuote
        locale={locale}
        quote={bundlePay}
        labels={bundleLabels}
        showTotal={bundlePayView(kind, bundlePay).showTotal}
      />
      {due}
    </>
  );
}
