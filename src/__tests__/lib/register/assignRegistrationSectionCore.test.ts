/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { assignRegistrationSectionCore } from "@/lib/register/assignRegistrationSectionCore";

// REGRESSION CHECK: assigning one section requotes the full bundle set. An agreed total stays only while the set is the same.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerAuthzDenied: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: vi.fn(async () => undefined),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("@/lib/register/assertSectionInInscriptionsCohort", () => ({
  assertSectionInInscriptionsCohort: async () => ({ ok: true }),
}));
vi.mock("@/lib/register/requestedSectionsHaveOpenSeats", () => ({
  requestedSectionsHaveOpenSeats: async () => true,
}));
vi.mock("@/lib/billing/bundlePricing/server/sendBundlePayMail", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/bundlePricing/server/sendBundlePayMail")>();
  return { ...actual, sendBundlePayMail: vi.fn(async () => ({ ok: true })) };
});
vi.mock("@/lib/i18n/dictionaries", () => ({
  getDictionary: async () => ({
    bundlePricing: { errors: { codes: {}, unknown: "x", codeSuffix: "Code: {code}" } },
    register: { documentInUse: "in use" },
    common: { emptyValue: "—" },
    admin: { registrations: { tutorAccountDefaultFirst: "Tutor", emptyValue: "—" } },
  }),
}));
vi.mock("@/lib/register/buildRegistrationEnrollmentFeeInsertFields", () => ({
  buildRegistrationEnrollmentFeeInsertFields: async () => ({
    fee_snapshot: { total: 80, currency: "CLP" },
    intake_state: "awaiting_fee",
    pay_token: "tok",
  }),
}));
vi.mock("@/lib/register/completePublicRegistrationSubmit", () => ({
  notifyPublicRegistrationReceived: vi.fn(async () => undefined),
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
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/import/bulkImportEnrollment", () => ({
  insertEnrollmentIfMissing: vi.fn(async () => ({ ok: true })),
}));
const accept = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/acceptRegistrationLead", () => ({
  acceptRegistrationLead: (...args: unknown[]) => accept(...args),
}));

function snapshot(ids: string[]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ids, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

describe("assignRegistrationSectionCore", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    accept.mockReset();
    accept.mockResolvedValue({ ok: true, studentId: "stu", pendingSectionIds: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the other sections after a replacement", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          intake_state: "awaiting_fee",
          fee_captured: false,
          fee_snapshot: snapshot(["w1", "w2"]),
          preferred_section_id: "w1",
          additional_section_ids: ["w2"],
          first_name: "Ana",
          last_name: "Perez",
          email: "ana@example.com",
          tutor_email: null,
          pay_token: "tok",
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1", "w2"], { agreed_total: 1000, monthly_total: 1000, amount_due: 1000 }),
      ],
    });
    const result = await assignRegistrationSectionCore({
      admin: db.client,
      session: db.client,
      locale: "es",
      registrationId: "reg",
      sectionId: "w3",
      joinDisposition: { kind: "behind" },
      actorId: "admin",
    });
    expect(result).toEqual({ ok: true });
    expect(db.tables.registrations[0].preferred_section_id).toBe("w3");
    expect(db.tables.registrations[0].additional_section_ids).toEqual(["w2"]);
    const quote = db.tables.registration_bundle_quotes[0];
    expect(quote.section_ids).toEqual(expect.arrayContaining(["w3", "w2"]));
    expect(quote.agreed_total).toBeNull();
  });

  it("keeps the agreed total when the assigned section is already in the set", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          intake_state: "awaiting_fee",
          fee_captured: false,
          fee_snapshot: snapshot(["w1", "w2"]),
          preferred_section_id: "w1",
          additional_section_ids: ["w2"],
          first_name: "Ana",
          last_name: "Perez",
          email: "ana@example.com",
          tutor_email: null,
          pay_token: "tok",
        },
      ],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1", "w2"], { agreed_total: 1000, monthly_total: 1000, amount_due: 1000 }),
      ],
    });
    const result = await assignRegistrationSectionCore({
      admin: db.client,
      session: db.client,
      locale: "es",
      registrationId: "reg",
      sectionId: "w2",
      joinDisposition: { kind: "behind" },
      actorId: "admin",
    });
    expect(result).toEqual({ ok: true });
    expect(db.tables.registrations[0].preferred_section_id).toBe("w2");
    expect(db.tables.registrations[0].additional_section_ids).toEqual(["w1"]);
    const quote = db.tables.registration_bundle_quotes[0];
    expect(quote.section_ids).toEqual(expect.arrayContaining(["w1", "w2"]));
    expect(quote.agreed_total).toBe(1000);
    expect(quote.amount_due).toBe(1000);
  });

  it("refuses a drop-in section assign", async () => {
    const drop = buildBundleQuote({
      plan: bundlePlanFixture(),
      sectionIds: ["w1"],
      today: "2026-12-30",
    });
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          status: "new",
          fee_snapshot: {
            total: 9000,
            currency: "CLP",
            bundle: {
              kind: "drop_in",
              status: "priced",
              year: 2027,
              month: 1,
              lines: [],
              classDate: "2027-01-04",
            },
          },
          preferred_section_id: "w1",
          additional_section_ids: [],
          first_name: "Ana",
          last_name: "Perez",
        },
      ],
    });
    void drop;
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "reg",
        sectionId: "w2",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_not_available" });
  });

  it("returns not_found when the lead is missing", async () => {
    const db = bundleDbFixture({ registrations: [] });
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "missing",
        sectionId: "w1",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "not_found" });
  });

  it("keeps the legacy assign when the snapshot has no marker", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          status: "new",
          fee_captured: false,
          fee_snapshot: { total: 80, currency: "CLP" },
          preferred_section_id: "other",
          additional_section_ids: [],
          first_name: "Ana",
          last_name: "Perez",
          email: "ana@example.com",
          tutor_email: null,
          pay_token: "tok",
        },
      ],
    });
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "reg",
        sectionId: "other",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: true });
    expect(db.tables.registrations[0].preferred_section_id).toBe("other");
  });

  it("finishes every quoted section when the bundle fee is already captured", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          dni: "12345678",
          status: "new",
          fee_captured: true,
          fee_snapshot: snapshot(["w1"]),
          preferred_section_id: "w1",
          additional_section_ids: [],
          first_name: "Ana",
          last_name: "Soto",
          email: "ana@example.com",
          birth_date: "2000-01-01",
        },
      ],
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { captured_at: "2026-12-30T12:00:00Z" })],
    });
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "reg",
        sectionId: "w1",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: true });
  });

  it("returns save_failed when the legacy assign cannot write", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          status: "new",
          fee_captured: false,
          fee_snapshot: { total: 80, currency: "CLP" },
          preferred_section_id: "other",
          additional_section_ids: [],
          first_name: "Ana",
          last_name: "Perez",
          email: "ana@example.com",
          tutor_email: null,
          pay_token: "tok",
        },
      ],
    });
    db.errors["registrations:update"] = { message: "down" };
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "reg",
        sectionId: "other",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: false, code: "save_failed" });
  });

  it("accepts a captured legacy lead after the assign", async () => {
    const db = bundleDbFixture({
      registrations: [
        {
          id: "reg",
          status: "new",
          fee_captured: true,
          fee_snapshot: { total: 80, currency: "CLP" },
          preferred_section_id: "other",
          additional_section_ids: [],
          first_name: "Ana",
          last_name: "Perez",
          email: "ana@example.com",
          tutor_email: null,
          pay_token: "tok",
        },
      ],
    });
    await expect(
      assignRegistrationSectionCore({
        admin: db.client,
        session: db.client,
        locale: "es",
        registrationId: "reg",
        sectionId: "other",
        joinDisposition: { kind: "behind" },
        actorId: "admin",
      }),
    ).resolves.toEqual({ ok: true });
    expect(accept).toHaveBeenCalled();
  });
});
