// REGRESSION CHECK: staff attendance pay goes through settle via moveDropInBookingAction.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDropInAttendanceStaff } from "@/hooks/useDropInAttendanceStaff";
import type { DropInBooking } from "@/types/bundlePricing";

const refresh = vi.fn();
const moveDropInBookingAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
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
  status: "pending_payment",
  personName: "Soto Ana",
};

describe("useDropInAttendanceStaff", () => {
  beforeEach(() => vi.clearAllMocks());

  it("records a payment and refreshes", async () => {
    moveDropInBookingAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useDropInAttendanceStaff({ locale: "en", initial: [booking] }),
    );
    act(() => result.current.moves.setPayTarget(booking));
    await act(async () => {
      await result.current.moves.move(booking, "paid", "transfer");
    });
    expect(moveDropInBookingAction).toHaveBeenCalledWith({
      locale: "en",
      bookingId: "b1",
      to: "paid",
      method: "transfer",
    });
    expect(result.current.rows[0]?.status).toBe("paid");
    expect(result.current.moves.payTarget).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the error code", async () => {
    moveDropInBookingAction.mockResolvedValueOnce({ ok: false, code: "bundle_payment_required" });
    const { result } = renderHook(() =>
      useDropInAttendanceStaff({ locale: "en", initial: [booking] }),
    );
    await act(async () => {
      await result.current.moves.move(booking, "paid");
    });
    expect(result.current.moves.error).toBe("bundle_payment_required");
    expect(refresh).not.toHaveBeenCalled();
  });
});
