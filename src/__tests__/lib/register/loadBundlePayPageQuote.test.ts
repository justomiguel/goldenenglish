/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { logSupabaseClientError } from "@/lib/logging/serverActionLog";
import { loadBundlePayPageQuote } from "@/lib/register/loadBundlePayPageQuote";

// REGRESSION CHECK: the pay page reads quote.lines, never hidden existing sections.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));

function snapshot(sectionIds = ["w1"]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("loadBundlePayPageQuote", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("returns null for a legacy token", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", pay_token: "tok", fee_snapshot: { total: 80, currency: "CLP" } }],
    });
    await expect(loadBundlePayPageQuote(db.client, "tok")).resolves.toBeNull();
  });

  it("returns quote lines and amountDue for a bundle token", async () => {
    const quote = bundleQuoteRow(["w1", "w2"]);
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          pay_token: "tok",
          fee_snapshot: snapshot(["w1", "w2"]),
          preferred_section_id: "w1",
          additional_section_ids: ["w2"],
        },
      ],
      registration_bundle_quotes: [quote],
    });
    const page = await loadBundlePayPageQuote(db.client, "tok");
    expect(page?.lines.map((line) => line.sectionId)).toEqual(["w1", "w2"]);
    expect(page?.amountDue).toBe(Number(quote.amount_due));
    expect(page?.status).toBe("priced");
  });

  it("falls back to the marker lines when the quote row is missing", async () => {
    const snap = snapshot(["w1"]);
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          pay_token: "tok",
          fee_snapshot: snap,
          preferred_section_id: "w1",
        },
      ],
      registration_bundle_quotes: [],
    });
    const page = await loadBundlePayPageQuote(db.client, "tok");
    expect(page?.lines.map((line) => line.sectionId)).toEqual(snap.bundle.lines.map((line) => line.sectionId));
    expect(page?.amountDue).toBe(snap.total);
  });

  it("logs a failed quote read and keeps the marker lines", async () => {
    const db = bundleDbFixture({ registrations: [{ id: "reg", pay_token: "tok", fee_snapshot: snapshot() }] });
    db.errors.registration_bundle_quotes = { message: "down" };
    const page = await loadBundlePayPageQuote(db.client, "tok");
    expect(page?.lines).toHaveLength(1);
    expect(logSupabaseClientError).toHaveBeenCalled();
  });

  it("reports a full drop-in date", async () => {
    const snap = snapshot();
    snap.bundle = { ...snap.bundle, kind: "drop_in", classDate: "2027-01-11" };
    const db = bundleDbFixture({
      registrations: [{ id: "reg", pay_token: "tok", fee_snapshot: snap }],
      section_enrollments: [{ id: "e", section_id: "w1", status: "active" }],
    });
    db.tables.academic_sections.find((row) => row.id === "w1")!.max_students = 1;
    expect((await loadBundlePayPageQuote(db.client, "tok"))?.dropInFull).toBe(true);
    db.errors.drop_in_bookings = { message: "down" };
    expect((await loadBundlePayPageQuote(db.client, "tok"))?.dropInFull).toBe(false);
  });
});
