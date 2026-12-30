import {
  isBundleErrorCode,
  type BundleErrorCode,
} from "@/lib/billing/bundlePricing/bundleErrorCode";

export type BundleErrorCopy = {
  codes: Record<BundleErrorCode, string>;
  unknown: string;
  codeSuffix: string;
};

export function bundleFailureMessage(code: string, copy: BundleErrorCopy): string {
  const sentence = isBundleErrorCode(code) ? copy.codes[code] : copy.unknown;
  return `${sentence} ${copy.codeSuffix.replace("{code}", code)}`;
}
