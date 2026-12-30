"use client";

import { createContext, use, type ReactNode } from "react";
import type { BundleMonthStatusLabels } from "@/lib/billing/bundleMonthStatusLabels";

const BundleMonthLabelsContext = createContext<BundleMonthStatusLabels | undefined>(undefined);

export function BundleMonthLabelsProvider({
  labels,
  children,
}: {
  labels?: BundleMonthStatusLabels;
  children: ReactNode;
}) {
  return <BundleMonthLabelsContext.Provider value={labels}>{children}</BundleMonthLabelsContext.Provider>;
}

export function useOptionalBundleMonthLabels(): BundleMonthStatusLabels | undefined {
  return use(BundleMonthLabelsContext);
}
