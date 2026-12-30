/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: gateway capture settles a bundle quote once, including drop-ins.

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerException: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
  logServerInfo: vi.fn(),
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
vi.mock("@/lib/audit", () => ({
  auditIdentityAction: vi.fn(async () => undefined),
}));
vi.mock("@/lib/import/bulkImportEnrollment", () => ({
  insertEnrollmentIfMissing: vi.fn(async () => ({ ok: true })),
}));

const mocks = vi.hoisted(() => ({
  resolveExistingStudentByDni: vi.fn(),
  createAcceptedStudentWithOptionalTutor: vi.fn(),
}));

vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: (...args: unknown[]) => mocks.resolveExistingStudentByDni(...args),
}));
vi.mock("@/lib/register/createAcceptedStudentWithOptionalTutor", () => ({
  createAcceptedStudentWithOptionalTutor: (...args: unknown[]) =>
    mocks.createAcceptedStudentWithOptionalTutor(...args),
}));

import { notifyAdminsRegistrationPlacement } from "@/lib/email/notifyAdminsRegistrationPlacement";
import { applyEnrollmentGatewayCapture } from "@/lib/register/applyEnrollmentGatewayCapture";

function snapshot(sectionIds = ["w1"]) {
  const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds, today: "2026-12-30" });
  if (!result.ok) throw new Error(result.code);
  return buildBundleSnapshot(result.quote, "2026-12-30T15:00:00Z");
}

function lead(over: Record<string, unknown> = {}) {
  return {
    id: "reg",
    status: "new",
    intake_state: "awaiting_fee",
    fee_captured: false,
    accepted_student_id: null,
    dni: "12345678",
    first_name: "Ana",
    last_name: "Soto",
    email: "ana@example.com",
    phone: "111",
    birth_date: "2000-01-01",
    preferred_section_id: "w1",
    additional_section_ids: [],
    tutor_name: null,
    tutor_dni: null,
    tutor_email: null,
    tutor_phone: null,
    tutor_relationship: null,
    tenant_extras: null,
    fee_snapshot: snapshot(),
    ...over,
  };
}

describe("applyEnrollmentGatewayCapture bundle path", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    vi.mocked(notifyAdminsRegistrationPlacement).mockClear();
    mocks.resolveExistingStudentByDni.mockReset().mockResolvedValue({ kind: "none" });
    mocks.createAcceptedStudentWithOptionalTutor.mockReset().mockResolvedValue({
      ok: true,
      studentId: "stu",
    });
  });
  afterEach(() => vi.useRealTimers());

  it("settles a priced bundle when the gateway amount matches amountDue", async () => {
    const quote = bundleQuoteRow(["w1"]);
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [quote],
    });
    const result = await applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: Number(quote.amount_due),
      gatewayCurrency: "CLP",
      locale: "en",
    });
    expect(result).toMatchObject({ ok: true, studentId: "stu" });
    expect(db.tables.registration_bundle_quotes[0].captured_at).toBeTruthy();
  });

  it("is idempotent on a repeated drop-in callback", async () => {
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
      drop_in_bookings: [
        { id: "bk", registration_id: "reg", section_id: "w1", class_date: "2027-01-11", status: "pending_payment" },
      ],
    });
    const first = await applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: 9000,
      gatewayCurrency: "CLP",
      locale: "en",
    });
    expect(first).toMatchObject({ ok: true, studentId: "" });
    expect(db.tables.registrations[0].status).toBe("new");
    const second = await applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: 9000,
      gatewayCurrency: "CLP",
      locale: "en",
    });
    expect(second).toMatchObject({ ok: true, skipped: "already_enrolled" });
    expect(db.tables.registrations[0].status).toBe("new");
  });

  it("skips when the gateway amount does not match the authoritative quote", async () => {
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    const result = await applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: 1,
      gatewayCurrency: "CLP",
      locale: "en",
    });
    expect(result).toEqual({ ok: true, skipped: "amount_mismatch" });
    expect(db.tables.registration_bundle_quotes[0].captured_at).toBeNull();
  });

  it("keeps fee_captured when enrollment fails after payment", async () => {
    const db = bundleDbFixture({
      registrations: [lead()],
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    });
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_section_full" } });
    const result = await applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: Number(bundleQuoteRow(["w1"]).amount_due),
      gatewayCurrency: "CLP",
      locale: "en",
    });
    expect(result).toEqual({ ok: true });
    expect(db.tables.registrations[0].fee_captured).toBe(true);
    expect(db.tables.registrations[0].intake_state).toBe("section_full");
    expect(notifyAdminsRegistrationPlacement).toHaveBeenCalledTimes(1);
  });

  const capture = (db: ReturnType<typeof bundleDbFixture>) =>
    applyEnrollmentGatewayCapture({
      admin: db.client,
      registrationId: "reg",
      gatewayAmount: Number(bundleQuoteRow(["w1"]).amount_due),
      gatewayCurrency: "CLP",
      locale: "en",
    });
  const open = (over: Record<string, unknown> = {}) =>
    bundleDbFixture({ registrations: [lead(over)], registration_bundle_quotes: [bundleQuoteRow(["w1"])] });

  it("records the payment when the account cannot be created", async () => {
    const db = open({ birth_date: null });
    expect(await capture(db)).toEqual({ ok: true });
    expect(db.tables.registrations[0]).toMatchObject({
      fee_captured: true,
      enrollment_fee_paid_method: "gateway",
      enrollment_fee_paid_on: "2026-12-30",
      intake_state: "needs_section",
    });
    expect(notifyAdminsRegistrationPlacement).toHaveBeenCalledTimes(1);
    expect(await capture(db)).toMatchObject({ ok: true, skipped: "already_enrolled" });
    expect(notifyAdminsRegistrationPlacement).toHaveBeenCalledTimes(1);
  });

  it("keeps the payment when the enrollment throws", async () => {
    mocks.resolveExistingStudentByDni.mockRejectedValue(new Error("down"));
    const db = open();
    expect(await capture(db)).toEqual({ ok: true });
    expect(db.tables.registrations[0].fee_captured).toBe(true);
  });

  it("enrolls with the paid quote even when prices changed later", async () => {
    const db = open();
    db.tables.cohort_bundle_price_groups.forEach((g) => (g.tiers = [{ units: 1, amount: 1 }]));
    expect(await capture(db)).toMatchObject({ ok: true, studentId: "stu" });
  });

  it("fails so the gateway retries when the payment mark is not saved", async () => {
    const db = open();
    db.errors["registrations:update"] = { message: "down" };
    expect(await capture(db)).toEqual({ ok: false });
    expect(await capture(bundleDbFixture({ registrations: [lead()] }))).toEqual({ ok: false });
  });
});
