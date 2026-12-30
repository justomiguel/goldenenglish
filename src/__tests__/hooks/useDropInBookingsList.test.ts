// REGRESSION CHECK: the drop-in list reloads the server page after a status move.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDropInBookingsList } from "@/hooks/useDropInBookingsList";
import type { DropInBooking } from "@/types/bundlePricing";

const refresh = vi.fn();
const listDropInBookingsAction = vi.fn();
const moveDropInBookingAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/admin/academic/dropInBookingActions", () => ({
  listDropInBookingsAction: (...args: unknown[]) => listDropInBookingsAction(...args),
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

describe("useDropInBookingsList", () => {
  beforeEach(() => vi.clearAllMocks());

  it("applies filters and reloads after a move", async () => {
    listDropInBookingsAction.mockResolvedValue({
      ok: true,
      page: { rows: [booking], total: 1, page: 1, pageSize: 25 },
    });
    moveDropInBookingAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useDropInBookingsList({
        locale: "en",
        cohortId: "cohort",
        initial: { rows: [], total: 0, page: 1, pageSize: 25 },
      }),
    );
    act(() => result.current.setFilter({ status: "paid" }));
    await act(async () => {
      await result.current.apply();
    });
    expect(result.current.page.total).toBe(1);
    act(() => result.current.setFilter({ status: "absent" }));
    await act(async () => {
      await result.current.goTo(2);
    });
    expect(listDropInBookingsAction).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "paid", page: 2 }),
    );
    await act(async () => {
      await result.current.moves.move(booking, "attended");
    });
    expect(moveDropInBookingAction).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the list error code", async () => {
    listDropInBookingsAction.mockResolvedValueOnce({ ok: false, code: "bundle_not_available" });
    const { result } = renderHook(() =>
      useDropInBookingsList({
        locale: "en",
        cohortId: "cohort",
        initial: { rows: [], total: 0, page: 1, pageSize: 25 },
      }),
    );
    await act(async () => {
      await result.current.apply();
    });
    expect(result.current.error).toBe("bundle_not_available");
  });
});

