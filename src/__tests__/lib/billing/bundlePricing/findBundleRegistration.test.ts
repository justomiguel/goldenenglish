import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  findBundleRegistration,
  touchesBundleCohort,
} from "@/lib/billing/bundlePricing/server/findBundleRegistration";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a lookup miss on a shared path returns null. The database guard still blocks a bad write.

function snapshot() {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ["w1"], today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("findBundleRegistration", () => {
  it("returns the marker or null", async () => {
    const db = bundleDbFixture();
    await expect(findBundleRegistration(db.client, "reg")).resolves.toBeNull();
    db.tables.registrations[0].fee_snapshot = snapshot();
    await expect(findBundleRegistration(db.client, "reg")).resolves.toMatchObject({ kind: "bundle" });
    await expect(findBundleRegistration(db.client, "missing")).resolves.toBeNull();
  });

  it("returns null when the client throws", async () => {
    const thrown = {
      from: () => {
        throw new Error("offline");
      },
    } as unknown as SupabaseClient;
    await expect(findBundleRegistration(thrown, "reg")).resolves.toBeNull();
  });

  it("detects whether sections touch the active plan cohort", async () => {
    const db = bundleDbFixture();
    await expect(touchesBundleCohort(db.client, [])).resolves.toBe(false);
    await expect(touchesBundleCohort(db.client, ["other"])).resolves.toBe(false);
    await expect(touchesBundleCohort(db.client, ["w1"])).resolves.toBe(true);
    const none = fakeBundleDb();
    await expect(touchesBundleCohort(none.client, ["w1"])).resolves.toBe(false);
    db.tables.cohort_bundle_price_plans[0].is_active = false;
    await expect(touchesBundleCohort(db.client, ["w1"])).resolves.toBe(false);
    const withPlan = bundleDbFixture();
    const original = withPlan.client.from.bind(withPlan.client);
    withPlan.client.from = ((table: string) => {
      if (table === "academic_sections") throw new Error("offline");
      return original(table);
    }) as typeof withPlan.client.from;
    await expect(touchesBundleCohort(withPlan.client, ["w1"])).resolves.toBe(false);
  });
});
