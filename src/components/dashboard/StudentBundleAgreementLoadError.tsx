import { bundleFailureMessage, type BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";

export function StudentBundleAgreementLoadError({
  code,
  errors,
}: {
  code: string;
  errors: BundleErrorCopy;
}) {
  return (
    <p
      role="alert"
      className="border-l-2 border-[var(--color-error)] pl-3 text-sm text-[var(--color-foreground)]"
    >
      {bundleFailureMessage(code, errors)}
    </p>
  );
}
