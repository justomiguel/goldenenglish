// REGRESSION CHECK: drop-in dialogs close after a failure so the error is visible.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDropInMoves } from "@/hooks/useDropInMoves";
import type { DropInBooking } from "@/types/bundlePricing";

const moveDropInBookingAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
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

describe("useDropInMoves", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports a successful move", async () => {
    moveDropInBookingAction.mockResolvedValueOnce({ ok: true });
    const onMoved = vi.fn();
    const { result } = renderHook(() => useDropInMoves("en", onMoved));
    await act(async () => result.current.move(booking, "attended"));
    expect(onMoved).toHaveBeenCalledWith(booking, "attended");
  });

  it("closes the dialog and keeps the code on failure", async () => {
    moveDropInBookingAction.mockResolvedValueOnce({ ok: false, code: "drop_in_status_invalid" });
    const onMoved = vi.fn();
    const { result } = renderHook(() => useDropInMoves("en", onMoved));
    act(() => result.current.setCancelTarget(booking));
    await act(async () => result.current.move(booking, "cancelled"));
    expect(result.current.cancelTarget).toBeNull();
    expect(result.current.error).toBe("drop_in_status_invalid");
    expect(onMoved).not.toHaveBeenCalled();
  });
});
