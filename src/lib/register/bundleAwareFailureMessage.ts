import { isBundleErrorCode } from "@/lib/billing/bundlePricing/bundleErrorCode";
import { bundleFailureMessage, type BundleErrorCopy } from "@/lib/billing/bundlePricing/bundleFailureMessage";
import { registrationMatriculaFailureMessage } from "@/lib/register/registrationMatriculaAlta";

/** Maps a failure code of a shared registration action. Bundle codes use their own copy. */
export function bundleAwareFailureMessage(
  code: string,
  sentences: Record<string, string | undefined>,
  unknownTemplate: string,
  bundleErrors?: BundleErrorCopy,
): string {
  if (bundleErrors && isBundleErrorCode(code)) return bundleFailureMessage(code, bundleErrors);
  return registrationMatriculaFailureMessage(code, sentences, unknownTemplate);
}
