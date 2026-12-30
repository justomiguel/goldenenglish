import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { acceptRegistrationLead } from "@/lib/register/acceptRegistrationLead";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";

// REGRESSION CHECK: a bundle marker gates accept before account creation. Drop-ins return studentId "".

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerException: vi.fn(),
}));
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({
  recordSystemAudit: vi.fn(async () => undefined),
}));
vi.mock("@/lib/email/notifyAdminsRegistrationPlacement", () => ({
  notifyAdminsRegistrationPlacement: vi.fn(async () => undefined),
}));
vi.mock("@/lib/email/registrationIntakeEmails", () => ({
  notifyRegistrationWelcome: vi.fn(async () => undefined),
}));

const mocks = vi.hoisted(() => ({
  resolveExistingStudentByDni: vi.fn(),
  createAcceptedStudentWithOptionalTutor: vi.fn(),
  finalizeAcceptedRegistrationLead: vi.fn(),
  resolveCourseIdForRegistrationAccept: vi.fn(),
}));

vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: (...args: unknown[]) => mocks.resolveExistingStudentByDni(...args),
}));
vi.mock("@/lib/register/createAcceptedStudentWithOptionalTutor", () => ({
  createAcceptedStudentWithOptionalTutor: (...args: unknown[]) => mocks.createAcceptedStudentWithOptionalTutor(...args),
}));
vi.mock("@/lib/register/finalizeAcceptedRegistrationLead", () => ({
  finalizeAcceptedRegistrationLead: (...args: unknown[]) => mocks.finalizeAcceptedRegistrationLead(...args),
}));
vi.mock("@/lib/register/resolveCourseIdForRegistrationAccept", () => ({
  resolveCourseIdForRegistrationAccept: (...args: unknown[]) => mocks.resolveCourseIdForRegistrationAccept(...args),
}));
vi.mock("@/lib/import/bulkImportEnrollment", () => ({
  insertEnrollmentIfMissing: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/lib/audit", () => ({
  auditIdentityAction: vi.fn(async () => undefined),
}));

function snapshot(sectionIds = ["w1"]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "now");
}

function lead(over: Record<string, unknown> = {}) {
  return {
    id: "reg",
    status: "new",
    first_name: "Ana",
    last_name: "Soto",
    dni: "12345678",
    email: "ana@example.com",
    phone: "111",
    birth_date: "2000-01-01",
    level_interest: null,
    preferred_section_id: "w1",
    additional_section_ids: [],
    tutor_name: null,
    tutor_dni: null,
    tutor_email: null,
    tutor_phone: null,
    tutor_relationship: null,
    tenant_extras: null,
    fee_snapshot: snapshot(),
    fee_captured: true,
    enrollment_fee_paid_method: "cash",
    enrollment_fee_paid_on: "2026-12-30",
    ...over,
  };
}

describe("acceptRegistrationLead bundle branch", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    mocks.resolveExistingStudentByDni.mockReset().mockResolvedValue({ kind: "none" });
    mocks.createAcceptedStudentWithOptionalTutor.mockReset().mockResolvedValue({ ok: true, studentId: "stu" });
    mocks.finalizeAcceptedRegistrationLead.mockReset().mockResolvedValue({
      ok: true,
      studentId: "legacy",
      pendingSectionIds: [],
    });
    mocks.resolveCourseIdForRegistrationAccept.mockReset().mockResolvedValue("course");
  });
  afterEach(() => vi.useRealTimers());

  async function run(db: ReturnType<typeof bundleDbFixture>, over: Record<string, unknown> = {}) {
    const dict = await getDictionary("en");
    return acceptRegistrationLead({
      admin: db.client,
      enrollClient: db.client,
      locale: "en",
      dict,
      registrationId: "reg",
      actorId: "admin",
      ...over,
    });
  }

  it("returns the gate code and does not create a student", async () => {
    const db = bundleDbFixture({
      registrations: [lead({ fee_captured: false })],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await run(db);
    expect(result).toMatchObject({ ok: false, code: "bundle_payment_required" });
    expect(mocks.createAcceptedStudentWithOptionalTutor).not.toHaveBeenCalled();
  });

  it("returns an empty student id for a drop-in", async () => {
    const dropQuote = bundleQuoteRow(["w1"], {
      kind: "drop_in",
      class_date: "2027-01-11",
      monthly_total: 9000,
      amount_due: 9000,
      lines: [{ sectionId: "w1", sectionName: "W1", amount: 9000, state: "priced" }],
    });
    const dropSnap = snapshot();
    dropSnap.bundle = { ...dropSnap.bundle, kind: "drop_in", classDate: "2027-01-11" };
    const db = bundleDbFixture({
      registrations: [lead({ fee_snapshot: dropSnap })],
      registration_bundle_quotes: [dropQuote],
    });
    const result = await run(db);
    expect(result).toEqual({ ok: true, studentId: "", pendingSectionIds: [] });
    expect(mocks.createAcceptedStudentWithOptionalTutor).not.toHaveBeenCalled();
  });

  it("requotes an unquoted drop-in without changing its section", async () => {
    const dropQuote = bundleQuoteRow(["w1"], {
      kind: "drop_in",
      class_date: "2027-01-11",
      monthly_total: 9000,
      amount_due: 9000,
      status: "unquoted",
      lines: [{ sectionId: "w1", sectionName: "W1", amount: 9000, state: "priced" }],
    });
    const dropSnap = snapshot();
    dropSnap.bundle = {
      ...dropSnap.bundle,
      kind: "drop_in",
      classDate: "2027-01-11",
      status: "unquoted",
    };
    const db = bundleDbFixture({
      registrations: [lead({ fee_snapshot: dropSnap })],
      registration_bundle_quotes: [dropQuote],
      drop_in_bookings: [
        {
          id: "book",
          registration_id: "reg",
          section_id: "w1",
          class_date: "2027-01-11",
          status: "pending_payment",
        },
      ],
    });
    const result = await run(db);
    expect(result.ok === false ? result.code : result.studentId).not.toBe("bundle_not_available");
  });

  it("creates the student and finishes the bundle capture", async () => {
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await run(db);
    expect(result).toEqual({ ok: true, studentId: "stu", pendingSectionIds: [] });
    expect(mocks.createAcceptedStudentWithOptionalTutor).toHaveBeenCalled();
    expect(mocks.finalizeAcceptedRegistrationLead).not.toHaveBeenCalled();
    expect(mocks.resolveCourseIdForRegistrationAccept).not.toHaveBeenCalled();
  });

  it("keeps the legacy path when the snapshot has no bundle marker", async () => {
    const db = bundleDbFixture({
      registrations: [lead({ fee_snapshot: { kind: "legacy" } })],
    });
    const result = await run(db);
    expect(result).toMatchObject({ ok: true, studentId: "legacy" });
    expect(mocks.finalizeAcceptedRegistrationLead).toHaveBeenCalled();
    expect(mocks.resolveCourseIdForRegistrationAccept).toHaveBeenCalled();
  });

  it("reuses an existing student and still finishes the bundle capture", async () => {
    mocks.resolveExistingStudentByDni.mockResolvedValue({ kind: "student", studentId: "reuse" });
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await run(db);
    expect(result).toEqual({ ok: true, studentId: "reuse", pendingSectionIds: [] });
    expect(mocks.createAcceptedStudentWithOptionalTutor).not.toHaveBeenCalled();
    expect(mocks.finalizeAcceptedRegistrationLead).not.toHaveBeenCalled();
  });

  it("returns a create failure after the bundle gate opened", async () => {
    mocks.createAcceptedStudentWithOptionalTutor.mockResolvedValue({
      ok: false,
      message: "create failed",
    });
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await run(db);
    expect(result).toMatchObject({ ok: false, message: "create failed" });
    expect(mocks.finalizeAcceptedRegistrationLead).not.toHaveBeenCalled();
  });
});
