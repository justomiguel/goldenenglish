// REGRESSION CHECK: the drop-in list pages on the server and returns the exact total.
import { describe, expect, it, vi } from "vitest";
import { loadDropInBookingsPage } from "@/lib/billing/bundlePricing/server/loadDropInBookingsPage";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));

function seed(db: ReturnType<typeof bundleDbFixture>) {
  db.tables.registrations = [
    { id: "reg-a", first_name: "Ana", last_name: "Soto" },
    { id: "reg-b", first_name: "Luis", last_name: "Paz" },
  ];
  db.tables.drop_in_bookings = [
    {
      id: "b1",
      registration_id: "reg-a",
      section_id: "w1",
      class_date: "2027-01-11",
      amount: 9000,
      currency: "CLP",
      status: "pending_payment",
    },
    {
      id: "b2",
      registration_id: "reg-b",
      section_id: "w2",
      class_date: "2027-01-12",
      amount: 9000,
      currency: "CLP",
      status: "paid",
    },
  ];
}

describe("loadDropInBookingsPage", () => {
  it("returns a page, the exact total, and surname-first names", async () => {
    const db = bundleDbFixture();
    seed(db);
    const page = await loadDropInBookingsPage(db.client, "cohort", { page: 1, pageSize: 1 });
    expect(page?.total).toBe(2);
    expect(page?.rows).toHaveLength(1);
    expect(page?.rows[0]?.personName).toMatch(/Soto|Paz/);
  });

  it("filters by section, status, and date", async () => {
    const db = bundleDbFixture();
    seed(db);
    const page = await loadDropInBookingsPage(db.client, "cohort", {
      sectionId: "w2",
      status: "paid",
      classDate: "2027-01-12",
    });
    expect(page?.total).toBe(1);
    expect(page?.rows[0]?.id).toBe("b2");
    expect(page?.rows[0]?.personName).toBe("Paz Luis");
  });

  it("returns null for another cohort", async () => {
    const db = bundleDbFixture();
    await expect(loadDropInBookingsPage(db.client, "other-cohort")).resolves.toBeNull();
  });
});
