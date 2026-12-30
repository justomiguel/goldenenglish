/** @vitest-environment node */
// REGRESSION CHECK: a bundle public submit quotes on the server, inserts through the RPC, and returns payPath or a review message.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { bundleDbFixture } from "@/__tests__/helpers/bundleDbFixture";
import { fakeBundleDb } from "@/__tests__/helpers/fakeBundleDb";

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

const seats = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/requestedSectionsHaveOpenSeats", () => ({
  requestedSectionsHaveOpenSeats: (...args: unknown[]) => seats(...args),
}));

const feeFields = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/buildRegistrationEnrollmentFeeInsertFields", () => ({
  buildRegistrationEnrollmentFeeInsertFields: (...args: unknown[]) => feeFields(...args),
}));

import {
  insertPublicRegistration,
  publicRegistrationSuccess,
  quotePublicRegistrationFee,
} from "@/lib/register/completePublicRegistrationSubmit";

describe("completePublicRegistrationSubmit bundle path", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    seats.mockReset();
    seats.mockResolvedValue(true);
    feeFields.mockReset();
    feeFields.mockResolvedValue({
      pay_token: "legacy",
      fee_snapshot: { total: 0, currency: "CLP" },
      intake_state: "none",
      fee_captured: false,
    });
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the legacy fee path when the request is not a bundle submit", async () => {
    const admin = fakeBundleDb().client;
    const quoted = await quotePublicRegistrationFee({
      supabase: { rpc: async () => ({ data: true, error: null }) },
      admin,
      sectionIds: ["other"],
      nowIso: "2026-12-30T15:00:00Z",
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;
    expect(quoted.bundle).toBeUndefined();
    expect(quoted.fields.pay_token).toBe("legacy");
  });

  it("quotes a priced bundle submit and returns payPath", async () => {
    const dict = await getDictionary("en");
    const db = bundleDbFixture();
    const quoted = await quotePublicRegistrationFee({
      supabase: { rpc: async () => ({ data: true, error: null }) },
      admin: db.client,
      sectionIds: ["w1"],
      nowIso: "2026-12-30T15:00:00Z",
      bundle: { locale: "en", dict, form: { notes: "" } },
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok || !quoted.bundle) throw new Error("expected bundle quote");
    const inserted = await insertPublicRegistration({ from: vi.fn() } as never, quoted.bundle, {
      first_name: "Ana",
      last_name: "Rojas",
      dni: "123",
      email: "ana@example.com",
      pay_token: quoted.fields.pay_token,
      preferred_section_id: "w1",
      additional_section_ids: [],
    });
    expect(inserted.error).toBeNull();
    const success = publicRegistrationSuccess(quoted.bundle, quoted.fields.pay_token);
    expect(success.ok).toBe(true);
    expect(success.payPath).toMatch(/\/matricula\//);
  });

  it("returns the review message when the quote needs staff", async () => {
    const dict = await getDictionary("en");
    const db = bundleDbFixture();
    const quoted = await quotePublicRegistrationFee({
      supabase: { rpc: async () => ({ data: true, error: null }) },
      admin: db.client,
      sectionIds: ["m1", "t1"],
      nowIso: "2026-12-30T15:00:00Z",
      bundle: { locale: "en", dict, form: { notes: "" } },
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok || !quoted.bundle) throw new Error("expected review quote");
    const success = publicRegistrationSuccess(quoted.bundle, quoted.fields.pay_token);
    expect(success).toEqual({ ok: true, message: dict.bundlePricing.submit.review });
  });

  it("fails closed when the picker form is present and the plan cannot be read", async () => {
    const dict = await getDictionary("en");
    const db = fakeBundleDb();
    db.errors.cohort_bundle_price_plans = { message: "down", code: "XX000" };
    const quoted = await quotePublicRegistrationFee({
      supabase: { rpc: async () => ({ data: true, error: null }) },
      admin: db.client,
      sectionIds: ["w1"],
      nowIso: "2026-12-30T15:00:00Z",
      bundle: { locale: "en", dict, form: { notes: "" } },
    });
    expect(quoted).toMatchObject({ ok: false, reason: "bundle", code: "bundle_quote_unavailable" });
  });
});
