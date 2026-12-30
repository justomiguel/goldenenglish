/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import {
  applyBundleStaffPayment,
  isLegacyBundleStaffPayment,
} from "@/lib/register/applyBundleStaffPayment";

// REGRESSION CHECK: staff payment settles the quoted amount and skips a legacy snapshot.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerException: vi.fn(),
}));
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("@/lib/register/createAcceptedStudentWithOptionalTutor", () => ({
  createAcceptedStudentWithOptionalTutor: async () => ({ ok: true, studentId: "stu" }),
}));
vi.mock("@/lib/email/notifyAdminsRegistrationPlacement", () => ({
  notifyAdminsRegistrationPlacement: vi.fn(async () => undefined),
}));
vi.mock("@/lib/email/registrationIntakeEmails", () => ({
  notifyRegistrationWelcome: vi.fn(async () => undefined),
}));
vi.mock("@/lib/audit", () => ({
  auditIdentityAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/import/bulkImportEnrollment", () => ({
  insertEnrollmentIfMissing: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => ({
    bundlePricing: { errors: { codes: {}, unknown: "x", codeSuffix: "Code: {code}" } },
    register: { documentInUse: "in use" },
    common: { emptyValue: "—" },
    admin: { registrations: { tutorAccountDefaultFirst: "Tutor", emptyValue: "—" } },
  }),
}));

function snapshot() {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ["w1"], today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("applyBundleStaffPayment", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the legacy path when the snapshot has no marker", async () => {
    const db = bundleDbFixture();
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: { total: 80 },
        method: "cash",
      }),
    ).resolves.toEqual({ kind: "legacy" });
  });

  it("rejects a staff amount that does not match the quote", async () => {
    const quote = bundleQuoteRow(["w1"]);
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: snapshot() }],
      registration_bundle_quotes: [quote],
    });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snapshot(),
        method: "cash",
        amount: 1,
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_amount_invalid" });
  });

  it("settles the quoted amount", async () => {
    const quote = bundleQuoteRow(["w1"]);
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          intake_state: "awaiting_fee",
          fee_captured: false,
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          phone: "111",
          birth_date: "2000-01-01",
          preferred_section_id: "w1",
          additional_section_ids: [],
          fee_snapshot: snapshot(),
        },
      ],
      registration_bundle_quotes: [quote],
    });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snapshot(),
        method: "cash",
        amount: Number(quote.amount_due),
      }),
    ).resolves.toEqual({ ok: true, studentId: "stu" });
    expect(db.tables.registration_bundle_quotes[0].captured_at).toBeTruthy();
  });

  it("returns bundle_quote_missing when the quote row is gone", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: snapshot() }],
      registration_bundle_quotes: [],
    });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snapshot(),
        method: "cash",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_quote_missing" });
  });

  it("finishes a priced quote with nothing due", async () => {
    const built = buildBundleQuote({
      plan: bundlePlanFixture(),
      sectionIds: ["w1"],
      today: "2026-12-30",
      agreement: { sectionKey: "w1", total: 0 },
    });
    if (!built.ok) throw new Error(built.code);
    const snap = buildBundleSnapshot(built.quote, "now");
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          intake_state: "awaiting_fee",
          fee_captured: false,
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          phone: "111",
          birth_date: "2000-01-01",
          preferred_section_id: "w1",
          additional_section_ids: [],
          fee_snapshot: snap,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], {
          amount_due: 0,
          monthly_total: 0,
          agreed_total: 0,
          lines: built.quote.lines,
        }),
      ],
    });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snap,
        method: "cash",
      }),
    ).resolves.toEqual({ ok: true, studentId: "stu" });
  });

  it("surfaces a settle failure", async () => {
    const quote = bundleQuoteRow(["w1"]);
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          birth_date: "2000-01-01",
          preferred_section_id: "w1",
          fee_snapshot: snapshot(),
        },
      ],
      registration_bundle_quotes: [quote],
    });
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_section_full" } });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snapshot(),
        method: "cash",
        amount: Number(quote.amount_due),
      }),
    ).resolves.toMatchObject({ ok: false });
  });

  it("refuses a quote that still needs review", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: snapshot() }],
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { status: "needs_review" })],
    });
    await expect(
      applyBundleStaffPayment({
        admin: db.client,
        registrationId: "reg",
        locale: "es",
        snapshot: snapshot(),
        method: "transfer",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_review_pending" });
  });

  it("treats only the legacy marker as the legacy staff path", () => {
    expect(isLegacyBundleStaffPayment({ kind: "legacy" })).toBe(true);
    expect(isLegacyBundleStaffPayment({ ok: true, studentId: "stu" })).toBe(false);
  });
});
