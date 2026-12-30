// REGRESSION CHECK: attendance marks refresh after a teacher records attended or absent.
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useDropInAttendanceMarks } from "@/hooks/useDropInAttendanceMarks";
import type { DropInBooking } from "@/types/bundlePricing";

const refresh = vi.fn();
const markDropInAttendanceAction = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/[locale]/dashboard/teacher/sections/dropInAttendanceActions", () => ({
  markDropInAttendanceAction: (...args: unknown[]) => markDropInAttendanceAction(...args),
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

describe("useDropInAttendanceMarks", () => {
  beforeEach(() => vi.clearAllMocks());

  it("marks attended and refreshes", async () => {
    markDropInAttendanceAction.mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() =>
      useDropInAttendanceMarks({ locale: "en", sectionId: "w1", initial: [booking] }),
    );
    await act(async () => {
      await result.current.mark(booking, "attended");
    });
    expect(result.current.rows[0]?.status).toBe("attended");
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the error code", async () => {
    markDropInAttendanceAction.mockResolvedValueOnce({ ok: false, code: "bundle_forbidden" });
    const { result } = renderHook(() =>
      useDropInAttendanceMarks({ locale: "en", sectionId: "w1", initial: [booking] }),
    );
    await act(async () => {
      await result.current.mark(booking, "absent");
    });
    expect(result.current.error).toBe("bundle_forbidden");
    expect(refresh).not.toHaveBeenCalled();
  });
});

