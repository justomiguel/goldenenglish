import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  bundleQuoteIsPrivate,
  bundleQuoteLabel,
  findBundleFamilyMailbox,
  sendBundlePayMail,
} from "@/lib/billing/bundlePricing/server/sendBundlePayMail";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: a private quote emails the mailbox on file. A skipped send is a failure.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

const mocks = vi.hoisted(() => ({
  sendBrandedEmail: vi.fn(),
  collectFamilyMailboxesForStudent: vi.fn(),
  absoluteUrlForRequest: vi.fn(),
  resolveExistingStudentByDni: vi.fn(),
}));

vi.mock("@/lib/email/templates/sendBrandedEmail", () => ({
  sendBrandedEmail: (...args: unknown[]) => mocks.sendBrandedEmail(...args),
}));
vi.mock("@/lib/email/collectFamilyMailboxesForStudent", () => ({
  collectFamilyMailboxesForStudent: (...args: unknown[]) => mocks.collectFamilyMailboxesForStudent(...args),
}));
vi.mock("@/lib/site/requestPublicUrl", () => ({
  absoluteUrlForRequest: (...args: unknown[]) => mocks.absoluteUrlForRequest(...args),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: (...args: unknown[]) => mocks.resolveExistingStudentByDni(...args),
}));

function lead(over: Record<string, unknown> = {}) {
  return {
    id: "reg",
    dni: "12345678",
    status: "new",
    first_name: "Ana",
    last_name: "Soto",
    email: "ana@example.com",
    tutor_name: "",
    tutor_email: "",
    birth_date: "2000-01-01",
    pay_token: "tok",
    fee_captured: false,
    ...over,
  };
}

describe("sendBundlePayMail", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    mocks.sendBrandedEmail.mockReset().mockResolvedValue({ ok: true, fromOverride: false });
    mocks.collectFamilyMailboxesForStudent.mockReset().mockResolvedValue({
      isMinor: true,
      studentEmail: "kid@example.com",
      tutorEmails: ["tutor@example.com"],
    });
    mocks.absoluteUrlForRequest.mockReset().mockResolvedValue(new URL("https://example.test/pay"));
    mocks.resolveExistingStudentByDni.mockReset().mockResolvedValue({ kind: "none" });
  });
  afterEach(() => vi.useRealTimers());

  it("detects a private quote and labels lines", () => {
    const result = buildBundleQuote({ plan: bundlePlanFixture(), sectionIds: ["w1"], today: "2026-12-30" });
    if (!result.ok) throw new Error(result.code);
    expect(bundleQuoteIsPrivate(result.quote)).toBe(false);
    expect(bundleQuoteIsPrivate({ ...result.quote, amountDue: 1 })).toBe(true);
    expect(bundleQuoteIsPrivate({ ...result.quote, lines: [] })).toBe(true);
    expect(bundleQuoteLabel(result.quote, "en")).toBe("W1");
    expect(bundleQuoteLabel({ ...result.quote, classDate: "2027-01-11" }, "en")).toBe("W1 (Monday, January 11)");
  });

  it("picks a deliverable family mailbox", async () => {
    await expect(findBundleFamilyMailbox("stu")).resolves.toBe("tutor@example.com");
    mocks.collectFamilyMailboxesForStudent.mockResolvedValue({
      isMinor: false,
      studentEmail: "adult@example.com",
      tutorEmails: [],
    });
    await expect(findBundleFamilyMailbox("stu")).resolves.toBe("adult@example.com");
    mocks.collectFamilyMailboxesForStudent.mockResolvedValue({
      isMinor: false,
      studentEmail: null,
      tutorEmails: [],
    });
    await expect(findBundleFamilyMailbox("stu")).resolves.toBeNull();
  });

  it("sends the pay link and stamps the mail time", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
      registrations: [lead()],
    });
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "en" })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.sendBrandedEmail).toHaveBeenCalledOnce();
    expect(db.tables.registrations[0].enrollment_fee_mail_sent_at).toBeTruthy();
  });

  it("covers locale fallback, token creation, minor tutor mail, and private quotes", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [
        bundleQuoteRow(["w2"], {
          amount_due: 18000,
          monthly_total: 48000,
          lines: [{ sectionId: "w2", sectionName: "W2", amount: 18000, state: "priced" }],
        }),
      ],
      registrations: [lead({ pay_token: "", birth_date: "2018-01-01", tutor_email: "tutor@example.com", tutor_name: "Tutor" })],
    });
    db.tables.registrations[0].accepted_student_id = "stu";
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "de" })).resolves.toEqual({
      ok: true,
    });
    expect(db.tables.registrations[0].pay_token).toMatch(/^[a-f0-9]+$/);
    expect(mocks.collectFamilyMailboxesForStudent).toHaveBeenCalled();
  });

  it("returns stable codes for closed, paid, review, zero due, missing mail, and send failure", async () => {
    const missing = bundleDbFixture({ registrations: [lead()] });
    await expect(sendBundlePayMail({ admin: missing.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_quote_missing",
    });
    const closed = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
      registrations: [lead({ status: "enrolled" })],
    });
    await expect(sendBundlePayMail({ admin: closed.client, registrationId: "reg", locale: "pt" })).resolves.toMatchObject({
      code: "bundle_registration_closed",
    });
    const paid = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { captured_at: "t" })],
      registrations: [lead()],
    });
    await expect(sendBundlePayMail({ admin: paid.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_already_paid",
    });
    const capturedLead = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
      registrations: [lead({ fee_captured: true })],
    });
    await expect(
      sendBundlePayMail({ admin: capturedLead.client, registrationId: "reg", locale: "es" }),
    ).resolves.toMatchObject({ code: "bundle_already_paid" });
    const review = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { status: "needs_review" })],
      registrations: [lead()],
    });
    await expect(sendBundlePayMail({ admin: review.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_review_pending",
    });
    const zero = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { amount_due: 0 })],
      registrations: [lead()],
    });
    await expect(sendBundlePayMail({ admin: zero.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_amount_invalid",
    });
    const noMail = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
      registrations: [lead({ email: "" })],
    });
    await expect(sendBundlePayMail({ admin: noMail.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_no_family_email",
    });
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"])],
      registrations: [lead()],
    });
    mocks.absoluteUrlForRequest.mockResolvedValue(null);
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_mail_failed",
    });
    mocks.absoluteUrlForRequest.mockResolvedValue(new URL("https://example.test/pay"));
    mocks.sendBrandedEmail.mockResolvedValue({ ok: true, skipped: true });
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_mail_failed",
    });
    mocks.sendBrandedEmail.mockResolvedValue({ ok: false });
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_mail_failed",
    });
    db.errors.registration_bundle_quotes = { message: "down" };
    await expect(sendBundlePayMail({ admin: db.client, registrationId: "reg", locale: "es" })).resolves.toMatchObject({
      code: "bundle_mail_failed",
    });
  });
});
