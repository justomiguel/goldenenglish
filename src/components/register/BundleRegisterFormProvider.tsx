"use client";

import { createContext, use, type ReactNode } from "react";
import type { BundleRegisterFormContext } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";

const BundleRegisterFormReactContext = createContext<BundleRegisterFormContext | null>(null);

export function BundleRegisterFormProvider({
  value,
  children,
}: {
  value: BundleRegisterFormContext | null;
  children: ReactNode;
}) {
  return (
    <BundleRegisterFormReactContext value={value}>{children}</BundleRegisterFormReactContext>
  );
}

export function useBundleRegisterFormContext(): BundleRegisterFormContext | null {
  return use(BundleRegisterFormReactContext);
}
