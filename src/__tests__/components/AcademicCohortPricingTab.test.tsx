// REGRESSION CHECK: the pricing editor shows plan settings, groups, preview, and drop-in list.
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AcademicCohortPricingTab } from "@/components/organisms/AcademicCohortPricingTab";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import en from "@/dictionaries/en.json";

vi.mock("@/app/[locale]/dashboard/admin/academic/bundlePlanActions", () => ({
  saveBundlePlanSettingsAction: vi.fn(async () => ({ ok: true })),
  saveBundleGroupAction: vi.fn(async () => ({ ok: true, id: "g" })),
  deleteBundleGroupAction: vi.fn(async () => ({ ok: true })),
  assignBundleSectionsAction: vi.fn(async () => ({ ok: true })),
  saveBundleInclusionsAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/[locale]/dashboard/admin/academic/dropInBookingActions", () => ({
  listDropInBookingsAction: vi.fn(async () => ({
    ok: true,
    page: { rows: [], total: 0, page: 1, pageSize: 25 },
  })),
  moveDropInBookingAction: vi.fn(async () => ({ ok: true })),
}));

describe("AcademicCohortPricingTab", () => {
  it("renders the editor and prices a sample selection", async () => {
    const user = userEvent.setup();
    render(
      <AcademicCohortPricingTab
        locale="en"
        cohortId="cohort"
        plan={bundlePlanFixture()}
        dropInPage={{ rows: [], total: 0, page: 1, pageSize: 25 }}
        dict={en.bundlePricing}
      />,
    );
    expect(screen.getByRole("button", { name: en.bundlePricing.setup.savePlan })).toBeInTheDocument();
    expect(screen.getByText(en.bundlePricing.setup.groupsTitle)).toBeInTheDocument();
    expect(screen.getByText(en.bundlePricing.setup.previewEmpty)).toBeInTheDocument();
    const preview = screen.getByText(en.bundlePricing.setup.previewTitle).closest("section")!;
    await user.click(within(preview).getByLabelText("W1"));
    expect(screen.getByText(/Monthly total/)).toBeInTheDocument();
    expect(screen.getByText(en.bundlePricing.setup.dropInTitle)).toBeInTheDocument();
  });

  it("asks to confirm a group delete", async () => {
    const user = userEvent.setup();
    render(
      <AcademicCohortPricingTab
        locale="en"
        cohortId="cohort"
        plan={bundlePlanFixture()}
        dropInPage={{ rows: [], total: 0, page: 1, pageSize: 25 }}
        dict={en.bundlePricing}
      />,
    );
    await user.click(screen.getAllByRole("button", { name: en.bundlePricing.setup.deleteGroup })[0]!);
    expect(screen.getByText(en.bundlePricing.setup.deleteGroupTitle)).toBeInTheDocument();
  });
});
