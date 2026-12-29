type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    __geGaConfigured?: string;
  }
}

/** Public institute pages send GA. Signed-in dashboards stay out. */
export function isInstitutePublicGaPath(pathname: string): boolean {
  return !/(^|\/)dashboard(\/|$)/.test(pathname);
}

export function installInstituteGtag(measurementId: string): void {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
  if (window.__geGaConfigured === measurementId) return;
  window.__geGaConfigured = measurementId;
  window.gtag("js", new Date());
  window.gtag("config", measurementId, { send_page_view: false });
}

export function trackInstituteGaPageView(pagePath: string): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  if (!isInstitutePublicGaPath(window.location.pathname)) return;
  window.gtag("event", "page_view", {
    page_path: pagePath,
    page_location: `${window.location.origin}${pagePath}`,
    page_title: document.title,
  });
}
