/** @vitest-environment jsdom */
// REGRESSION CHECK: trial hides plan sections, bundle mode ignores first_open, and the old picker stays when no plan section is offered.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import type { BundleRegisterFormContext } from "@/lib/billing/bundlePricing/bundleRegisterFormContext";
import en from "@/dictionaries/en.json";

vi.mock("@/hooks/useAppSurface", () => ({
  useAppSurface: () => "web-desktop",
}));

import { BundleRegisterFormProvider } from "@/components/register/BundleRegisterFormProvider";
import { RegisterFormSectionFields } from "@/components/register/RegisterFormSectionFields";

const plan = bundlePlanFixture();
const context: BundleRegisterFormContext = {
  plan,
  today: "2026-12-30",
  copy: en.bundlePricing as BundleRegisterFormContext["copy"],
  contact: { email: "hola@example.com", phone: "123" },
  offeredPlanSectionIds: ["w1"],
};

const options = [
  { id: "w1", label: "W1", hasOpenSeat: true, offersTrial: true, slots: [] },
  { id: "other", label: "Other", hasOpenSeat: true, offersTrial: true, slots: [] },
  { id: "other2", label: "Other 2", hasOpenSeat: true, offersTrial: true, slots: [] },
];

describe("RegisterFormSectionFields", () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
  });

  it("keeps the old picker when the form offers no plan section", () => {
    render(
      <BundleRegisterFormProvider value={context}>
        <RegisterFormSectionFields
          locale="en"
          dict={en.register}
          sectionOptions={[
            { id: "other", label: "Other", hasOpenSeat: true, offersTrial: true, slots: [] },
            { id: "other2", label: "Other 2", hasOpenSeat: true, offersTrial: true, slots: [] },
          ]}
          selectedSectionIds={[]}
          onSelectedSectionIdsChange={() => {}}
          sectionMode="student_choice"
        />
      </BundleRegisterFormProvider>,
    );
    expect(screen.getByLabelText(en.register.level)).toBeInTheDocument();
    expect(screen.queryByText(en.bundlePricing.picker.title)).not.toBeInTheDocument();
  });

  it("shows the bundle picker even when sectionMode is first_open", async () => {
    render(
      <BundleRegisterFormProvider value={context}>
        <RegisterFormSectionFields
          locale="en"
          dict={en.register}
          sectionOptions={options}
          selectedSectionIds={["w1"]}
          onSelectedSectionIdsChange={() => {}}
          sectionMode="first_open"
        />
      </BundleRegisterFormProvider>,
    );
    await waitFor(() => {
      expect(screen.getByText(en.bundlePricing.picker.title)).toBeInTheDocument();
    });
    expect(screen.getByRole("checkbox", { name: /W1/i })).toBeInTheDocument();
  });

  it("hides plan sections from a trial form that still offers another cohort", () => {
    render(
      <BundleRegisterFormProvider value={context}>
        <RegisterFormSectionFields
          locale="en"
          dict={en.register}
          sectionOptions={options}
          selectedSectionIds={[]}
          onSelectedSectionIdsChange={() => {}}
          sectionMode="student_choice"
          intent="trial"
        />
      </BundleRegisterFormProvider>,
    );
    expect(screen.getByRole("option", { name: "Other" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Other 2" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "W1" })).not.toBeInTheDocument();
    expect(screen.queryByText(en.bundlePricing.picker.title)).not.toBeInTheDocument();
  });
});
