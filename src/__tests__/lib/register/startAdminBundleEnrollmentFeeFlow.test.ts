/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import {
  isLegacyBundleFeeFlow,
  startAdminBundleEnrollmentFeeFlow,
} from "@/lib/register/startAdminBundleEnrollmentFeeFlow";

// REGRESSION CHECK: the staff fee flow requotes the full set and does not rewrite a captured quote.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: vi.fn(async () => undefined),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
const touches = vi.hoisted(() => vi.fn());
vi.mock("@/lib/billing/bundlePricing/server/findBundleRegistration", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/billing/bundlePricing/server/findBundleRegistration")
  >();
  return {
    ...actual,
    touchesBundleCohort: (...args: unknown[]) => touches(...args),
  };
});
vi.mock("@/lib/billing/bundlePricing/server/sendBundlePayMail", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/bundlePricing/server/sendBundlePayMail")>();
  return { ...actual, sendBundlePayMail: vi.fn(async () => ({ ok: true })) };
});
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
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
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

function snapshot(ids: string[]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ids, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("startAdminBundleEnrollmentFeeFlow", () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    const actual = await vi.importActual<
      typeof import("@/lib/billing/bundlePricing/server/findBundleRegistration")
    >("@/lib/billing/bundlePricing/server/findBundleRegistration");
    touches.mockReset();
    touches.mockImplementation(actual.touchesBundleCohort);
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the legacy path when there is no plan marker", async () => {
    const db = bundleDbFixture({
      cohort_bundle_price_plans: [],
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: { total: 80 } }],
    });
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: { total: 80 },
        feeCaptured: false,
        sectionIds: ["other"],
      }),
    ).resolves.toEqual({ kind: "legacy" });
  });

  it("refuses to rewrite a captured quote", async () => {
    const db = bundleDbFixture({
      registrations: [
        { id: "reg", dni: "12345678", status: "new", fee_captured: true, fee_snapshot: snapshot(["w1"]) },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { captured_at: "2026-12-30T12:00:00Z" })],
    });
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snapshot(["w1"]),
        feeCaptured: true,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_already_paid" });
  });

  it("requotes the full set and keeps the agreed total", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          pay_token: "tok",
          preferred_section_id: "w1",
          additional_section_ids: ["w2"],
          fee_snapshot: snapshot(["w1", "w2"]),
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1", "w2"], { agreed_total: 1000, monthly_total: 1000, amount_due: 1000 }),
      ],
    });
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snapshot(["w1", "w2"]),
        feeCaptured: false,
        sectionIds: ["w1", "w2"],
      }),
    ).resolves.toEqual({ ok: true });
    const quote = db.tables.registration_bundle_quotes[0];
    expect(quote.section_ids).toEqual(["w1", "w2"]);
    expect(quote.agreed_total).toBe(1000);
    expect(quote.amount_due).toBe(1000);
  });

  it("requotes a drop-in without changing the section", async () => {
    const snap = snapshot(["w1"]);
    snap.bundle = { ...snap.bundle, kind: "drop_in", classDate: "2027-01-04" };
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          pay_token: "tok",
          preferred_section_id: "w1",
          fee_snapshot: snap,
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { kind: "drop_in", class_date: "2027-01-04" }),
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
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snap,
        feeCaptured: false,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: true });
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
    const snap = buildBundleSnapshot(built.quote, "now");
    const db = bundleDbFixture({
      registrations: [
        { id: "reg", dni: "12345678", status: "new", fee_snapshot: snap, pay_token: "tok" },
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
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snap,
        feeCaptured: false,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_review_pending" });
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
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          birth_date: "2000-01-01",
          preferred_section_id: "w1",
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
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snap,
        feeCaptured: false,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: true });
  });

  it("keeps the legacy path when the plan lookup throws", async () => {
    touches.mockRejectedValue(new Error("down"));
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", fee_snapshot: { total: 80 } }],
    });
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: { total: 80 },
        feeCaptured: false,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ kind: "legacy" });
  });

  it("returns save_failed when the mail stamp cannot be written", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: false,
          pay_token: "tok",
          preferred_section_id: "w1",
          fee_snapshot: snapshot(["w1"]),
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    db.errors["registrations:update"] = { message: "down" };
    await expect(
      startAdminBundleEnrollmentFeeFlow({
        admin: db.client,
        locale: "es",
        registrationId: "reg",
        snapshot: snapshot(["w1"]),
        feeCaptured: false,
        sectionIds: ["w1"],
      }),
    ).resolves.toEqual({ ok: false, code: "save_failed" });
  });

  it("treats only the legacy marker as the legacy fee flow", () => {
    expect(isLegacyBundleFeeFlow({ kind: "legacy" })).toBe(true);
    expect(isLegacyBundleFeeFlow({ ok: true })).toBe(false);
  });
});
