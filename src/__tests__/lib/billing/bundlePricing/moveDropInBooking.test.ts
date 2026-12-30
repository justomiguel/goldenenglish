// REGRESSION CHECK: unpaid cancel closes later payment. Paid uses settleBundleRegistration.
import { describe, expect, it, vi } from "vitest";
import { moveDropInBooking } from "@/lib/billing/bundlePricing/server/moveDropInBooking";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

const settle = vi.fn();
vi.mock("@/lib/billing/bundlePricing/server/settleBundleRegistration", () => ({
  settleBundleRegistration: (...args: unknown[]) => settle(...args),
}));

function dbWith(status: string) {
  return fakeBundleDb({
    drop_in_bookings: [
      { id: "b1", registration_id: "reg", section_id: "w1", status },
    ],
    registrations: [
      { id: "reg", pay_token: "tok", fee_captured: false, fee_snapshot: { total: 9000 }, intake_state: "awaiting_fee" },
    ],
  });
}

describe("moveDropInBooking", () => {
  it("cancels an unpaid booking and blocks later payment", async () => {
    const db = dbWith("pending_payment");
    await expect(
      moveDropInBooking(db.client, {
        bookingId: "b1",
        to: "cancelled",
        locale: "en",
        actorId: "admin",
      }),
    ).resolves.toMatchObject({ ok: true, from: "pending_payment" });
    expect(db.tables.drop_in_bookings[0]?.status).toBe("cancelled");
    expect(db.tables.registrations[0]?.pay_token).not.toBe("tok");
    expect(db.tables.registrations[0]?.intake_state).toBe("none");
  });

  it("marks pending as paid through settleBundleRegistration", async () => {
    settle.mockResolvedValueOnce({ ok: true });
    const db = dbWith("pending_payment");
    await expect(
      moveDropInBooking(db.client, {
        bookingId: "b1",
        to: "paid",
        locale: "en",
        actorId: "admin",
        method: "cash",
      }),
    ).resolves.toMatchObject({ ok: true });
    expect(settle).toHaveBeenCalledWith(
      expect.objectContaining({ registrationId: "reg", payment: { method: "cash" } }),
    );
  });

  it("lets a teacher mark attended and refuses a teacher cancel", async () => {
    const db = dbWith("paid");
    await expect(
      moveDropInBooking(db.client, {
        bookingId: "b1",
        to: "attended",
        locale: "en",
        actorId: "teacher",
        teacherOnly: true,
      }),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      moveDropInBooking(db.client, {
        bookingId: "b1",
        to: "cancelled",
        locale: "en",
        actorId: "teacher",
        teacherOnly: true,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_forbidden" });
  });

  it("does not write a booking of another section", async () => {
    const db = dbWith("paid");
    await expect(
      moveDropInBooking(db.client, { bookingId: "b1", to: "attended", locale: "en", actorId: "t", teacherOnly: true, sectionId: "w2" }),
    ).resolves.toEqual({ ok: false, code: "bundle_forbidden" });
    expect(db.tables.drop_in_bookings[0]?.status).toBe("paid");
  });

  it("refuses an illegal move and a missing method", async () => {
    const db = dbWith("pending_payment");
    await expect(
      moveDropInBooking(db.client, { bookingId: "b1", to: "attended", locale: "en", actorId: "admin" }),
    ).resolves.toEqual({ ok: false, code: "drop_in_status_invalid" });
    await expect(
      moveDropInBooking(db.client, { bookingId: "b1", to: "paid", locale: "en", actorId: "admin" }),
    ).resolves.toEqual({ ok: false, code: "bundle_payment_required" });
  });
});
