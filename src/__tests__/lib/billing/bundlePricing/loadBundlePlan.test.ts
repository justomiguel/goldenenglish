import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findBundlePlanRef,
  loadBundlePlan,
  loadBundlePlanRef,
} from "@/lib/billing/bundlePricing/server/loadBundlePlan";
import { BundleDbFailure } from "@/lib/billing/bundlePricing/server/bundleDb";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a missing plan table means no plan. A read error after a picker submit fails closed.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
}));

describe("loadBundlePlan", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns none when the table is missing or the row is incomplete", async () => {
    const missing = fakeBundleDb();
    missing.errors.cohort_bundle_price_plans = { message: "missing", code: "42P01" };
    await expect(findBundlePlanRef(missing.client)).resolves.toEqual({ kind: "none" });
    missing.errors.cohort_bundle_price_plans = { message: "missing", code: "PGRST205" };
    await expect(findBundlePlanRef(missing.client)).resolves.toEqual({ kind: "none" });
    const empty = fakeBundleDb({ cohort_bundle_price_plans: [{ id: 1 }] });
    await expect(findBundlePlanRef(empty.client)).resolves.toEqual({ kind: "none" });
    await expect(loadBundlePlan(empty.client, "2026-12-30")).resolves.toBeNull();
  });

  it("returns an error for other failures and for a thrown client", async () => {
    const db = fakeBundleDb();
    db.errors.cohort_bundle_price_plans = { message: "boom", code: "XX000" };
    await expect(findBundlePlanRef(db.client)).resolves.toMatchObject({ kind: "error" });
    await expect(loadBundlePlan(db.client)).rejects.toBeInstanceOf(BundleDbFailure);
    await expect(loadBundlePlanRef(db.client)).resolves.toBeNull();
    const thrown = {
      from: () => {
        throw new Error("offline");
      },
    } as unknown as SupabaseClient;
    await expect(findBundlePlanRef(thrown)).resolves.toMatchObject({ kind: "error", error: { message: "offline" } });
    const thrownRaw = {
      from: () => {
        throw "offline";
      },
    } as unknown as SupabaseClient;
    await expect(findBundlePlanRef(thrownRaw)).resolves.toMatchObject({ error: { message: "offline" } });
    await expect(loadBundlePlanRef(thrown)).resolves.toBeNull();
  });

  it("loads the fixture plan and maps sections", async () => {
    const db = bundleDbFixture();
    const ref = await loadBundlePlanRef(db.client);
    expect(ref).toEqual({ id: "plan", cohortId: "cohort", isActive: true });
    const plan = await loadBundlePlan(db.client, "2026-12-30");
    expect(plan).toMatchObject({ id: "plan", currency: "CLP", isActive: true, dropInAmount: 9000 });
    expect(plan?.sections.find((s) => s.id === "t1")?.includedSectionIds).toEqual(["w4"]);
    expect(plan?.groups).toHaveLength(4);
  });

  it("uses the section fee or the cohort default for an ungrouped section", async () => {
    const db = bundleDbFixture({
      academic_sections: [
        ...bundlePlanFixture().sections.map((s) => ({
          id: s.id,
          cohort_id: "cohort",
          name: s.name,
          schedule_slots: s.slots,
          starts_on: s.startsOn,
          ends_on: s.endsOn,
          archived_at: null,
          max_students: 30,
        })),
        {
          id: "solo",
          cohort_id: "cohort",
          name: "Solo",
          schedule_slots: [],
          starts_on: "2027-03-01",
          ends_on: "2027-03-31",
          archived_at: null,
        },
        {
          id: "plain",
          cohort_id: "cohort",
          name: "Plain",
          schedule_slots: [],
          starts_on: "not-a-date",
          ends_on: "2027-02-26",
          archived_at: null,
        },
      ],
      section_fee_plans: [
        {
          id: "fee",
          section_id: "solo",
          effective_from_year: 2027,
          effective_from_month: 3,
          monthly_fee: 12000,
          currency: "CLP",
          archived_at: null,
        },
      ],
    });
    db.tables.cohort_bundle_price_sections = db.tables.cohort_bundle_price_sections.filter((r) => r.section_id !== "solo");
    const plan = await loadBundlePlan(db.client, "2026-12-30");
    expect(plan?.sections.find((s) => s.id === "solo")?.ownMonthlyFee).toBe(12000);
    expect(plan?.sections.find((s) => s.id === "plain")?.ownMonthlyFee).toBe(20000);
  });

  it("returns null when the plan row disappears after the ref lookup", async () => {
    const db = bundleDbFixture();
    const original = db.client.from.bind(db.client);
    let hits = 0;
    db.client.from = ((table: string) => {
      const q = original(table);
      if (table === "cohort_bundle_price_plans") {
        hits += 1;
        if (hits > 1) db.tables.cohort_bundle_price_plans = [];
      }
      return q;
    }) as typeof db.client.from;
    await expect(loadBundlePlan(db.client, "2026-12-30")).resolves.toBeNull();
  });

  it("maps a null drop-in amount", async () => {
    const db = bundleDbFixture();
    db.tables.cohort_bundle_price_plans[0].drop_in_amount = null;
    const plan = await loadBundlePlan(db.client, "2026-12-30");
    expect(plan?.dropInAmount).toBeNull();
  });
});
