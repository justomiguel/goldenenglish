import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InstituteGoogleAnalytics } from "@/components/analytics/InstituteGoogleAnalytics";

const pathname = vi.hoisted(() => ({ value: "/es" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.value,
  useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("next/script", () => ({
  default: ({ src }: { src?: string }) => <script data-testid="ga-script" data-src={src} />,
}));

// REGRESSION CHECK: A saved tenant id must load gtag on public pages. Dashboard paths must not.

describe("InstituteGoogleAnalytics", () => {
  beforeEach(() => {
    pathname.value = "/es";
    window.gtag = vi.fn();
    window.__geGaConfigured = undefined;
  });

  it("loads the GA4 script and records a page view", () => {
    render(<InstituteGoogleAnalytics measurementId="G-Q4S7X79P7H" />);
    expect(screen.getByTestId("ga-script")).toHaveAttribute(
      "data-src",
      "https://www.googletagmanager.com/gtag/js?id=G-Q4S7X79P7H",
    );
    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "page_view",
      expect.objectContaining({ page_path: "/es" }),
    );
  });

  it("does not load the tag on the dashboard", () => {
    pathname.value = "/es/dashboard/admin";
    render(<InstituteGoogleAnalytics measurementId="G-Q4S7X79P7H" />);
    expect(screen.queryByTestId("ga-script")).toBeNull();
    expect(window.gtag).not.toHaveBeenCalled();
  });
});
