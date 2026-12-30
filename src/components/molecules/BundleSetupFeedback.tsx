import { bundleFailureMessage, type BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";

interface BundleSetupFeedbackProps {
  error: string | null;
  errors: BundleErrorCopy;
  /** Shown only when the last save worked. */
  savedLabel?: string | null;
}

export function BundleSetupFeedback({ error, errors, savedLabel }: BundleSetupFeedbackProps) {
  if (error) {
    return (
      <p role="alert" className="border-l-2 border-[var(--color-error)] pl-3 text-sm text-[var(--color-foreground)]">
        {bundleFailureMessage(error, errors)}
      </p>
    );
  }
  if (!savedLabel) return null;
  return (
    <p role="status" className="text-sm text-[var(--color-foreground)]">
      {savedLabel}
    </p>
  );
}
