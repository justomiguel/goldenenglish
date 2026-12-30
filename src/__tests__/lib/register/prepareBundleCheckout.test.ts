/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import type { RegistrationPayLead } from "@/lib/register/loadRegistrationPayLeadByToken";

// REGRESSION CHECK: checkout requotes a bundle lead and refuses a changed amount.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

const resolveStudent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: (...args: unknown[]) => resolveStudent(...args),
}));

import {
  checkoutChargeFromPrepared,
  prepareBundleCheckout,
} from "@/lib/register/prepareBundleCheckout";

function pricedQuote(sectionIds = ["w1"]) {
  const result = buildBundleQuote({
    plan: bundlePlanFixture(),
    sectionIds,
    today: "2026-12-30",
  });
  if (!result.ok) throw new Error(result.code);
  return result.quote;
}

function leadFrom(row: Record<string, unknown>): RegistrationPayLead {
  const snapshot = (row.fee_snapshot ?? {}) as { total?: unknown; currency?: unknown };
  return {
    id: String(row.id),
    status: String(row.status ?? "new"),
    intakeState: String(row.intake_state ?? "none"),
    feeCaptured: row.fee_captured === true,
    snapshotTotal: Number(snapshot.total ?? 0),
    snapshotCurrency: String(snapshot.currency ?? "CLP"),
    preferredSectionId: row.preferred_section_id == null ? null : String(row.preferred_section_id),
    proposedSectionId: null,
    additionalSectionIds: [],
    isMinor: false,
    studentEmail: "ana@example.com",
    tutorEmail: null,
    firstName: "Ana",
    lastName: "Perez",
    tutorName: null,
    feeSnapshot: row.fee_snapshot ?? {},
  };
}

describe("prepareBundleCheckout", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    resolveStudent.mockReset();
    resolveStudent.mockResolvedValue({ kind: "none" });
  });
  afterEach(() => vi.useRealTimers());

  it("leaves a legacy lead unchanged", async () => {
    const db = bundleDbFixture();
    const lead = leadFrom({
      id: "reg",
      status: "new",
      fee_snapshot: { total: 80, currency: "CLP" },
    });
    await expect(prepareBundleCheckout(db.client, lead)).resolves.toEqual({
      ok: true,
      kind: "legacy",
    });
  });

  it("returns the authoritative amount when the quote is unchanged", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(quote, "2026-12-30T15:00:00Z");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          pay_token: "tok",
          preferred_section_id: "w1",
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0]));
    expect(result).toMatchObject({
      ok: true,
      kind: "bundle",
      amountDue: quote.amountDue,
      currency: quote.currency,
    });
  });

  it("returns bundle_quote_changed when the live quote no longer matches", async () => {
    const stale = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot({ ...stale, amountDue: 1, monthlyTotal: 1 }, "2026-12-30T15:00:00Z");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          pay_token: "tok",
          preferred_section_id: "w1",
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { amount_due: 1, monthly_total: 1 })],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "bundle_quote_changed" });
  });

  it("blocks a quote that still needs review", async () => {
    const built = buildBundleQuote({
      plan: bundlePlanFixture(),
      sectionIds: ["w1"],
      today: "2026-12-30",
      discountRequested: true,
      notes: "beca",
    });
    if (!built.ok) throw new Error(built.code);
    const snapshot = buildBundleSnapshot(built.quote, "2026-12-30T15:00:00Z");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          status: built.quote.status,
          amount_due: built.quote.amountDue,
          monthly_total: built.quote.monthlyTotal,
          discount_requested: true,
          notes: "beca",
          reasons: built.quote.reasons,
        }),
      ],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "bundle_review_pending" });
  });

  it("blocks a priced quote with nothing due", async () => {
    const built = buildBundleQuote({
      plan: bundlePlanFixture(),
      sectionIds: ["w1"],
      today: "2026-12-30",
      agreement: { sectionKey: "w1", total: 0 },
    });
    if (!built.ok) throw new Error(built.code);
    const snapshot = buildBundleSnapshot(built.quote, "2026-12-30T15:00:00Z");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          amount_due: built.quote.amountDue,
          monthly_total: built.quote.monthlyTotal,
          agreed_total: 0,
          lines: built.quote.lines,
        }),
      ],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "no_amount" });
  });

  it("blocks a closed registration", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(quote, "2026-12-30T15:00:00Z");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "rejected",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "bundle_registration_closed" });
  });

  it("blocks a cancelled drop-in booking", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(
      { ...quote, kind: "drop_in", classDate: "2027-01-04" },
      "2026-12-30T15:00:00Z",
    );
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { kind: "drop_in", class_date: "2027-01-04" }),
      ],
      drop_in_bookings: [
        { id: "book", registration_id: "reg", section_id: "w1", class_date: "2027-01-04", status: "cancelled" },
      ],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "drop_in_status_invalid" });
  });

  it("requotes an unquoted drop-in without changing its section", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(
      { ...quote, kind: "drop_in", classDate: "2027-01-04" },
      "2026-12-30T15:00:00Z",
    );
    snapshot.bundle.status = "unquoted";
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
          preferred_section_id: "w1",
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          kind: "drop_in",
          class_date: "2027-01-04",
          status: "unquoted",
          amount_due: 9000,
          monthly_total: 9000,
        }),
      ],
      drop_in_bookings: [
        {
          id: "book",
          registration_id: "reg",
          section_id: "w1",
          class_date: "2027-01-04",
          status: "pending_payment",
        },
      ],
    });
    const result = await prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0]));
    expect(result).toEqual({ ok: false, code: "bundle_quote_changed" });
    expect(db.tables.registration_bundle_quotes[0]).toMatchObject({
      kind: "drop_in",
      section_ids: ["w1"],
    });
  });

  it("blocks a drop-in booking that is already paid", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(
      { ...quote, kind: "drop_in", classDate: "2027-01-04" },
      "2026-12-30T15:00:00Z",
    );
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { kind: "drop_in", class_date: "2027-01-04" }),
      ],
      drop_in_bookings: [
        { id: "book", registration_id: "reg", section_id: "w1", class_date: "2027-01-04", status: "paid" },
      ],
    });
    await expect(
      prepareBundleCheckout(db.client, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "drop_in_status_invalid" });
  });

  it("refuses checkout when the drop-in booking lookup fails", async () => {
    const quote = pricedQuote(["w1"]);
    const snapshot = buildBundleSnapshot(
      { ...quote, kind: "drop_in", classDate: "2027-01-04" },
      "2026-12-30T15:00:00Z",
    );
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          fee_snapshot: snapshot,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { kind: "drop_in", class_date: "2027-01-04", amount_due: 9000, monthly_total: 9000 }),
      ],
      drop_in_bookings: [
        {
          id: "book",
          registration_id: "reg",
          section_id: "w1",
          class_date: "2027-01-04",
          status: "pending_payment",
        },
      ],
    });
    const admin = {
      from: (table: string) => {
        if (table === "drop_in_bookings") throw new Error("down");
        return db.client.from(table);
      },
      rpc: db.client.rpc.bind(db.client),
    };
    await expect(
      prepareBundleCheckout(admin as never, leadFrom(db.tables.registrations[0])),
    ).resolves.toEqual({ ok: false, code: "bundle_quote_unavailable" });
  });

  it("charges amountDue for a bundle and the snapshot total for a legacy lead", () => {
    const quote = pricedQuote(["w1"]);
    const lead = leadFrom({
      id: "reg",
      status: "new",
      fee_snapshot: { total: 80, currency: "CLP" },
      preferred_section_id: "w1",
    });
    expect(
      checkoutChargeFromPrepared(lead, {
        ok: true,
        kind: "bundle",
        amountDue: quote.amountDue,
        currency: quote.currency,
        quote: { ...quote, sectionIds: ["w1", "w2"] },
      }),
    ).toEqual({
      amount: quote.amountDue,
      currency: quote.currency,
      sectionIds: ["w1"],
    });
    expect(
      checkoutChargeFromPrepared(lead, {
        ok: true,
        kind: "bundle",
        amountDue: 9000,
        currency: "CLP",
        quote: { ...quote, kind: "drop_in", classDate: "2027-01-04" },
      }),
    ).toEqual({ amount: 9000, currency: "CLP", sectionIds: [] });
    expect(checkoutChargeFromPrepared(lead, { ok: true, kind: "legacy" })).toEqual({
      amount: 80,
      currency: "CLP",
      sectionIds: ["w1"],
    });
  });
});
