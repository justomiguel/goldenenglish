"use client";

import { Suspense, useEffect } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import {
  installInstituteGtag,
  isInstitutePublicGaPath,
  trackInstituteGaPageView,
} from "@/lib/analytics/instituteGoogleAnalytics";

export interface InstituteGoogleAnalyticsProps {
  measurementId: string;
}

function InstituteGaHits({ measurementId }: InstituteGoogleAnalyticsProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const query = search.toString();
  const publicPath = isInstitutePublicGaPath(pathname);

  useEffect(() => {
    if (!publicPath) return;
    installInstituteGtag(measurementId);
  }, [publicPath, measurementId]);

  useEffect(() => {
    if (!publicPath) return;
    const pagePath = query ? `${pathname}?${query}` : pathname;
    trackInstituteGaPageView(pagePath);
  }, [publicPath, pathname, query]);

  if (!publicPath) return null;

  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      strategy="afterInteractive"
    />
  );
}

export function InstituteGoogleAnalytics({ measurementId }: InstituteGoogleAnalyticsProps) {
  return (
    <Suspense fallback={null}>
      <InstituteGaHits measurementId={measurementId} />
    </Suspense>
  );
}
