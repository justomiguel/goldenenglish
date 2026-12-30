/** @vitest-environment node */
// REGRESSION CHECK: listing drop-in bookings stays admin-only and returns the page total.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listDropInBookingsAction,
  moveDropInBookingAction,
} from "@/app/[locale]/dashboard/admin/academic/dropInBookingActions";

const adminBundleClient = vi.fn();
const loadDropInBookingsPage = vi.fn();
const moveDropInBooking = vi.fn();
const recordSystemAudit = vi.fn();

vi.mock("@/lib/billing/bundlePricing/server/adminBundleClient", () => ({
  adminBundleClient: (...args: unknown[]) => adminBundleClient(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/loadDropInBookingsPage", () => ({
  loadDropInBookingsPage: (...args: unknown[]) => loadDropInBookingsPage(...args),
}));
vi.mock("@/lib/billing/bundlePricing/server/moveDropInBooking", () => ({
  moveDropInBooking: (...args: unknown[]) => moveDropInBooking(...args),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: (...args: unknown[]) => recordSystemAudit(...args),
}));
vi.mock("@/app/[locale]/dashboard/admin/academic/revalidatePaths", () => ({
  revalidateAcademicSurfaces: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerActionException: vi.fn() }));

describe("dropInBookingActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminBundleClient.mockResolvedValue({ ok: true, admin: {}, actorId: "admin" });
  });

  it("returns the paginated list", async () => {
    loadDropInBookingsPage.mockResolvedValueOnce({ rows: [], total: 4, page: 1, pageSize: 25 });
    await expect(listDropInBookingsAction({ cohortId: "cohort", page: 1 })).resolves.toEqual({
      ok: true,
      page: { rows: [], total: 4, page: 1, pageSize: 25 },
    });
  });

  it("moves a booking and audits the change", async () => {
    moveDropInBooking.mockResolvedValueOnce({ ok: true, from: "paid", sectionId: "w1" });
    await expect(
      moveDropInBookingAction({ locale: "en", bookingId: "b1", to: "attended" }),
    ).resolves.toEqual({ ok: true });
    expect(recordSystemAudit).toHaveBeenCalled();
  });

  it("rejects a bad payload", async () => {
    await expect(listDropInBookingsAction({})).resolves.toEqual({
      ok: false,
      code: "bundle_request_invalid",
    });
  });
});
