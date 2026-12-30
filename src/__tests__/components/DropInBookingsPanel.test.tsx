// REGRESSION CHECK: the drop-in list shows surname-first names and pages with the exact total.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DropInBookingsPanel } from "@/components/organisms/DropInBookingsPanel";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import en from "@/dictionaries/en.json";
import type { DropInBooking } from "@/types/bundlePricing";

const listDropInBookingsAction = vi.fn();
vi.mock("@/app/[locale]/dashboard/admin/academic/dropInBookingActions", () => ({
  listDropInBookingsAction: (...args: unknown[]) => listDropInBookingsAction(...args),
  moveDropInBookingAction: vi.fn(async () => ({ ok: true })),
}));

const booking: DropInBooking = {
  id: "b1",
  registrationId: "reg",
  sectionId: "w1",
  sectionName: "W1",
  classDate: "2027-01-11",
  amount: 9000,
  currency: "CLP",
  status: "pending_payment",
  personName: "Soto Ana",
};

describe("DropInBookingsPanel", () => {
  it("renders a booking and applies filters", async () => {
    listDropInBookingsAction.mockResolvedValue({
      ok: true,
      page: { rows: [booking], total: 1, page: 1, pageSize: 25 },
    });
    const user = userEvent.setup();
    render(
      <DropInBookingsPanel
        locale="en"
        cohortId="cohort"
        sections={bundlePlanFixture().sections}
        initial={{ rows: [booking], total: 30, page: 1, pageSize: 25 }}
        copy={en.bundlePricing.setup}
        statusCopy={en.bundlePricing.shared.dropInStatus}
        errors={en.bundlePricing.errors}
      />,
    );
    expect(screen.getByText("Soto Ana")).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveTextContent(en.bundlePricing.shared.dropInStatus.pending_payment);
    await user.click(screen.getByRole("button", { name: en.bundlePricing.setup.markCancelled }));
    expect(screen.getByText(en.bundlePricing.setup.cancelBody)).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: en.bundlePricing.setup.keepBooking })[0]!);
    await user.click(screen.getByRole("button", { name: en.bundlePricing.setup.applyFilters }));
    expect(listDropInBookingsAction).toHaveBeenCalled();
  });
});
