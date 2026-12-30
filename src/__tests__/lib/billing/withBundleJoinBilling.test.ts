/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { JoinBillingDispositionPort } from "@/lib/billing/applyJoinBillingDisposition";
import { indexBundleCharges } from "@/lib/billing/bundlePricing/bundleChargePlans";
import { withBundleJoinBilling } from "@/lib/billing/withBundleJoinBilling";

// REGRESSION CHECK: joining a bundle section mid-cycle writes no exempt rows for earlier months.

const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/billing/bundlePricing/server/loadBundleCharges", () => ({ loadBundleCharges: load }));

const admin = {} as SupabaseClient;
const facts = vi.fn();
const insertExempt = vi.fn();
const record = vi.fn();
const slot = (sectionId: string, month: number) => ({ studentId: "s", sectionId, year: 2027, month, actorId: "a" });
const charge = (month: number) => ({ studentId: "s", sectionId: "b", year: 2027, month, amount: 10, state: "priced" as const, currency: "CLP" });

function makePort() {
  const base = { loadSectionFacts: facts, insertExempt, recordApprovedJoinMonth: record };
  return withBundleJoinBilling(base as unknown as JoinBillingDispositionPort, admin);
}

beforeEach(() => {
  vi.clearAllMocks();
  facts.mockResolvedValue([{ sectionId: "b" }]);
  insertExempt.mockResolvedValue({ ok: true });
  record.mockResolvedValue({ ok: true });
  load.mockResolvedValue(indexBundleCharges(["b", "empty"], "CLP", [charge(3), charge(2)]));
});

describe("withBundleJoinBilling", () => {
  it("skips uncharged bundle months and keeps the rest", async () => {
    const port = makePort();
    await port.loadSectionFacts("s", ["b", "x"]);
    expect(load).toHaveBeenCalledWith({ studentIds: ["s"], sectionIds: ["b", "x"] }, admin);
    expect(await port.insertExempt(slot("b", 1))).toEqual({ ok: true });
    expect(insertExempt).not.toHaveBeenCalled();
    await port.insertExempt(slot("b", 2));
    await port.insertExempt(slot("x", 1));
    expect(insertExempt).toHaveBeenCalledTimes(2);
  });

  it("records the first charged month when the join month has no charge", async () => {
    const port = makePort();
    await port.loadSectionFacts("s", ["b"]);
    await port.recordApprovedJoinMonth(slot("b", 1));
    await port.recordApprovedJoinMonth(slot("b", 3));
    await port.recordApprovedJoinMonth(slot("x", 1));
    expect(await port.recordApprovedJoinMonth(slot("empty", 1))).toEqual({ ok: true });
    expect(record.mock.calls.map(([c]) => c)).toEqual([slot("b", 2), slot("b", 3), slot("x", 1)]);
  });

  it("reads no charges without sections", async () => {
    facts.mockResolvedValue([]);
    expect(await makePort().loadSectionFacts("s", ["b"])).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });

  it("returns no facts when charges fail", async () => {
    load.mockRejectedValue(new Error("down"));
    expect(await makePort().loadSectionFacts("s", ["b"])).toEqual([]);
  });
});
