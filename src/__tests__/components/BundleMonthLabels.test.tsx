import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BundleMonthLabelsProvider,
  useOptionalBundleMonthLabels,
} from "@/components/billing/BundleMonthLabels";

// REGRESSION CHECK: cells read included and price-pending labels from context.

function Probe() {
  const labels = useOptionalBundleMonthLabels();
  return <span>{labels?.included ?? "none"}</span>;
}

describe("BundleMonthLabelsProvider", () => {
  it("exposes the labels to descendants", () => {
    render(
      <BundleMonthLabelsProvider labels={{ included: "Included", pricePending: "Pending" }}>
        <Probe />
      </BundleMonthLabelsProvider>,
    );
    expect(screen.getByText("Included")).toBeInTheDocument();
  });

  it("leaves labels unset when the provider has none", () => {
    render(
      <BundleMonthLabelsProvider>
        <Probe />
      </BundleMonthLabelsProvider>,
    );
    expect(screen.getByText("none")).toBeInTheDocument();
  });
});
