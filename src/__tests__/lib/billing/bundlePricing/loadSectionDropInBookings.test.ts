// REGRESSION CHECK: attendance loads open drop-in bookings only for plan-cohort sections.
import { describe, expect, it, vi } from "vitest";
import { loadSectionDropInBookings } from "@/lib/billing/bundlePricing/server/loadSectionDropInBookings";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

describe("loadSectionDropInBookings", () => {
  it("returns bookings for the shown dates", async () => {
    const db = bundleDbFixture();
    db.tables.registrations = [{ id: "reg-a", first_name: "Ana", last_name: "Soto" }];
    db.tables.drop_in_bookings = [
      {
        id: "b1",
        registration_id: "reg-a",
        section_id: "w1",
        class_date: "2027-01-11",
        amount: 9000,
        currency: "CLP",
        status: "paid",
      },
      {
        id: "b2",
        registration_id: "reg-a",
        section_id: "w1",
        class_date: "2027-01-18",
        amount: 9000,
        currency: "CLP",
        status: "cancelled",
      },
    ];
    const rows = await loadSectionDropInBookings(db.client, "cohort", "w1", "2027-01-04");
    expect(rows).toHaveLength(1);
    expect(rows[0]?.personName).toBe("Soto Ana");
  });

  it("returns an empty list for another cohort or no dates", async () => {
    const db = bundleDbFixture();
    await expect(loadSectionDropInBookings(db.client, "cohort", "other", "2027-01-04")).resolves.toEqual([]);
    await expect(loadSectionDropInBookings(db.client, "cohort", "w1", "2027-01-04")).resolves.toEqual([]);
  });
});
