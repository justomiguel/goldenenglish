// REGRESSION CHECK: the preview stays empty until staff select a sample class.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BundlePricePreview } from "@/components/organisms/BundlePricePreview";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import en from "@/dictionaries/en.json";

describe("BundlePricePreview", () => {
  it("shows the engine total after a sample selection", async () => {
    const user = userEvent.setup();
    render(
      <BundlePricePreview
        locale="en"
        plan={bundlePlanFixture()}
        copy={en.bundlePricing.setup}
        shared={en.bundlePricing.shared}
      />,
    );
    expect(screen.getByText(en.bundlePricing.setup.previewEmpty)).toBeInTheDocument();
    await user.click(screen.getByLabelText("W1"));
    expect(screen.queryByText(en.bundlePricing.setup.previewEmpty)).not.toBeInTheDocument();
    expect(screen.getByText(/Monthly total/)).toBeInTheDocument();
  });

  it("hides the total when staff must confirm it", async () => {
    const user = userEvent.setup();
    render(
      <BundlePricePreview
        locale="en"
        plan={bundlePlanFixture()}
        copy={en.bundlePricing.setup}
        shared={en.bundlePricing.shared}
      />,
    );
    for (const name of ["W1", "W2", "W3", "W4", "W5"]) await user.click(screen.getByLabelText(name));
    expect(screen.getByText(en.bundlePricing.shared.reasons.tier_missing)).toBeInTheDocument();
    expect(screen.queryByText(/Monthly total/)).not.toBeInTheDocument();
  });
});
