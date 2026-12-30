// REGRESSION CHECK: teachers mark attended or absent. Staff can also mark paid.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DropInAttendanceStaffList } from "@/components/organisms/DropInAttendanceStaffList";
import { DropInAttendanceTeacherList } from "@/components/organisms/DropInAttendanceTeacherList";
import en from "@/dictionaries/en.json";
import type { DropInBooking } from "@/types/bundlePricing";

const markDropInAttendanceAction = vi.fn();
const moveDropInBookingAction = vi.fn();
vi.mock("@/app/[locale]/dashboard/teacher/sections/dropInAttendanceActions", () => ({
  markDropInAttendanceAction: (...args: unknown[]) => markDropInAttendanceAction(...args),
}));
vi.mock("@/app/[locale]/dashboard/admin/academic/dropInBookingActions", () => ({
  moveDropInBookingAction: (...args: unknown[]) => moveDropInBookingAction(...args),
}));

const booking: DropInBooking = {
  id: "b1",
  registrationId: "reg",
  sectionId: "w1",
  sectionName: "W1",
  classDate: "2027-01-11",
  amount: 9000,
  currency: "CLP",
  status: "paid",
  personName: "Soto Ana",
};

describe("drop-in attendance lists", () => {
  it("lets a teacher mark a paid booking attended", async () => {
    markDropInAttendanceAction.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(
      <DropInAttendanceTeacherList locale="en" sectionId="w1" bookings={[booking]} copy={en.bundlePricing} />,
    );
    expect(screen.getByText(/Soto Ana/)).toHaveTextContent("Monday, January 11");
    expect(screen.getByText(en.bundlePricing.dropIn.teacherHint)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.bundlePricing.dropIn.markAttended }));
    expect(markDropInAttendanceAction).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: en.bundlePricing.setup.markPaid })).not.toBeInTheDocument();
  });

  it("lets staff mark a pending booking paid with a method", async () => {
    moveDropInBookingAction.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(
      <DropInAttendanceStaffList
        locale="en"
        bookings={[{ ...booking, status: "pending_payment" }]}
        copy={en.bundlePricing}
      />,
    );
    expect(screen.queryByText(en.bundlePricing.dropIn.teacherHint)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.bundlePricing.setup.markPaid }));
    await user.click(screen.getByRole("button", { name: en.bundlePricing.setup.confirmPay }));
    expect(moveDropInBookingAction).toHaveBeenCalledWith(
      expect.objectContaining({ bookingId: "b1", to: "paid", method: "cash" }),
    );
  });
});
