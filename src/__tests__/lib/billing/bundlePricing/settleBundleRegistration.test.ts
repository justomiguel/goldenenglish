import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { settleBundleRegistration } from "@/lib/billing/bundlePricing/server/settleBundleRegistration";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";

// REGRESSION CHECK: settle confirms the quoted amount. A missing code gets its own cause.

const accept = vi.hoisted(() => vi.fn());
vi.mock("@/lib/register/acceptRegistrationLead", () => ({
  acceptRegistrationLead: (...args: unknown[]) => accept(...args),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));

describe("settleBundleRegistration", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    accept.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("fails closed when the quote cannot be read", async () => {
    const db = bundleDbFixture();
    db.errors.registration_bundle_quotes = { message: "down" };
    const result = await settleBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      locale: "en",
    });
    expect(result).toMatchObject({ ok: false, code: "bundle_quote_unavailable" });
    expect(accept).not.toHaveBeenCalled();
  });

  it("accepts with the quoted amount when a payment is given", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    accept.mockResolvedValue({ ok: true, studentId: "stu", pendingSectionIds: [] });
    const result = await settleBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      locale: "es",
      payment: { method: "cash" },
      actorId: "admin",
    });
    expect(result).toMatchObject({ ok: true, studentId: "stu" });
    expect(accept).toHaveBeenCalledWith(
      expect.objectContaining({
        paidCapture: true,
        feePayment: expect.objectContaining({ method: "cash", amount: 30000 }),
        actorId: "admin",
      }),
    );
  });

  it("accepts without a payment and maps a missing code", async () => {
    const db = bundleDbFixture({ registration_bundle_quotes: [bundleQuoteRow(["w1"])] });
    accept.mockResolvedValue({ ok: false, message: "no" });
    const result = await settleBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      locale: "pt",
      payment: null,
    });
    expect(result).toMatchObject({ ok: false, code: "bundle_account_failed" });
    expect(accept.mock.calls[0][0].paidCapture).toBe(false);
  });

  it("keeps a code returned by accept", async () => {
    const db = bundleDbFixture();
    accept.mockResolvedValue({ ok: false, message: "need pay", code: "bundle_payment_required" });
    const result = await settleBundleRegistration({
      admin: db.client,
      registrationId: "reg",
      locale: "en",
      payment: { method: "transfer", paidOn: "2026-12-29" },
    });
    expect(result).toMatchObject({ ok: false, code: "bundle_payment_required" });
    expect(accept.mock.calls[0][0].feePayment.amount).toBe(0);
  });
});
