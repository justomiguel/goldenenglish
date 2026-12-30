import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureBundleRegistration,
  checkBundleCapture,
  readMarkedBundlePayment,
  revertBundleCapture,
} from "@/lib/billing/bundlePricing/server/captureBundleRegistration";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";

// REGRESSION CHECK: a second capture of the same registration is idempotent.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));
vi.mock("@/lib/audit/domainAudit", () => ({
  auditFinanceAction: vi.fn(async () => undefined),
}));

describe("captureBundleRegistration", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("reads a marked payment and falls back to other", async () => {
    const db = bundleDbFixture();
    await expect(readMarkedBundlePayment(db.client, "reg")).resolves.toBeNull();
    db.tables.registrations[0].fee_captured = true;
    db.tables.registrations[0].enrollment_fee_paid_method = "cash";
    db.tables.registrations[0].enrollment_fee_paid_on = "2026-12-29T00:00:00Z";
    await expect(readMarkedBundlePayment(db.client, "reg")).resolves.toEqual({
      method: "cash",
      paidOn: "2026-12-29",
    });
    db.tables.registrations[0].enrollment_fee_paid_method = "nope";
    db.tables.registrations[0].enrollment_fee_paid_on = null;
    await expect(readMarkedBundlePayment(db.client, "reg")).resolves.toMatchObject({ method: "other" });
  });

  it("checks capture gates", async () => {
    const db = bundleDbFixture();
    await expect(checkBundleCapture(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_quote_missing",
    });
    db.tables.registration_bundle_quotes = [bundleQuoteRow(["w1"], { status: "needs_review" })];
    await expect(checkBundleCapture(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_review_pending",
    });
    db.tables.registration_bundle_quotes = [bundleQuoteRow(["w1"])];
    await expect(checkBundleCapture(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_payment_required",
    });
    const paid = await checkBundleCapture(db.client, "reg", { method: "transfer", paidOn: "2026-12-30" });
    expect(paid.ok).toBe(true);
    db.errors.registration_bundle_quotes = { message: "down" };
    await expect(checkBundleCapture(db.client, "reg")).resolves.toMatchObject({
      ok: false,
      code: "bundle_quote_unavailable",
    });
  });

  it("captures once and then returns already", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1", "w2"])] });
    const first = await captureBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      studentId: "stu",
      payment: { method: "cash", paidOn: "2026-12-30" },
      actorId: "admin",
    });
    expect(first).toMatchObject({ ok: true, already: false, paymentIds: ["pay"] });
    expect(db.tables.registrations[0].fee_captured).toBe(true);
    expect(db.tables.user_events).toHaveLength(1);
    const second = await captureBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      studentId: "stu",
      payment: { method: "cash", paidOn: "2026-12-30" },
    });
    expect(second).toMatchObject({ ok: true, already: true });
  });

  it("captures a zero-due quote without a payment", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { amount_due: 0, monthly_total: 0 })],
    });
    const result = await captureBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      studentId: null,
    });
    expect(result.ok).toBe(true);
  });

  it("records a full section and a generic capture failure", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.rpc.bundle_capture = () => ({ error: { message: "bundle_section_full" } });
    await expect(
      captureBundleRegistration({
        admin: db.client,
        registrationId: "reg",
        studentId: "stu",
        payment: { method: "cash", paidOn: "2026-12-30" },
      }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_section_full" });
    expect(db.tables.registrations[0].intake_state).toBe("section_full");
    db.rpc.bundle_capture = () => ({ error: { message: "other" } });
    await expect(
      captureBundleRegistration({
        admin: db.client,
        registrationId: "reg",
        studentId: "stu",
        payment: { method: "cash", paidOn: "2026-12-30" },
      }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_capture_failed" });
    expect(db.tables.registrations[0].intake_state).toBe("needs_section");
  });

  it("logs a user event insert failure and still succeeds", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.errors["user_events:insert"] = { message: "event fail" };
    const result = await captureBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      studentId: "stu",
      payment: { method: "gateway", paidOn: "2026-12-30" },
    });
    expect(result.ok).toBe(true);
  });

  it("returns capture failed when the write throws", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.errors["registrations:update"] = { message: "write" };
    await expect(
      captureBundleRegistration({
        admin: db.client,
        registrationId: "reg",
        studentId: "stu",
        payment: { method: "cash", paidOn: "2026-12-30" },
      }),
    ).resolves.toMatchObject({ ok: false, code: "bundle_capture_failed" });
  });

  it("reverts a capture and reports a revert failure", async () => {
    const db = bundleDbFixture({
      registration_bundle_quotes: [bundleQuoteRow(["w1"], { captured_at: "t", student_id: "stu" })],
    });
    await expect(revertBundleCapture(db.client, "reg", "admin")).resolves.toEqual({ ok: true });
    expect(db.tables.registration_bundle_quotes[0].captured_at).toBeNull();
    db.rpc.bundle_revert = () => ({ error: { message: "no" } });
    await expect(revertBundleCapture(db.client, "reg", "admin")).resolves.toMatchObject({
      ok: false,
      code: "bundle_save_failed",
    });
  });

  it("treats a missing rpc payload as an empty capture result", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    db.rpc.bundle_capture = () => ({ data: null });
    const result = await captureBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      studentId: "stu",
      payment: { method: "cash", paidOn: "2026-12-30" },
    });
    expect(result).toMatchObject({ ok: true, already: false, paymentIds: [] });
  });
});
