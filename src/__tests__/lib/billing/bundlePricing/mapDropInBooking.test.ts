// REGRESSION CHECK: booking names use surname first.
import { describe, expect, it } from "vitest";
import { asDropInStatus, mapDropInBooking } from "@/lib/billing/bundlePricing/server/mapDropInBooking";

describe("mapDropInBooking", () => {
  it("maps a booking and formats the person name", () => {
    expect(asDropInStatus("paid")).toBe("paid");
    expect(asDropInStatus("nope")).toBeNull();
    expect(
      mapDropInBooking(
        {
          id: "b1",
          registration_id: "r1",
          section_id: "w1",
          class_date: "2027-01-11",
          amount: 9000,
          currency: "CLP",
          status: "pending_payment",
        },
        { first_name: "Ana", last_name: "Soto" },
        "W1",
      ),
    ).toMatchObject({ personName: "Soto Ana", status: "pending_payment", sectionName: "W1" });
  });

  it("returns null for a bad status", () => {
    expect(mapDropInBooking({ id: "b1", status: "nope" }, undefined, "W1")).toBeNull();
  });
});
