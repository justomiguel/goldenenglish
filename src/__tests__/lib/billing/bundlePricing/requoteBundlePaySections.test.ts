/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { requoteBundlePaySections } from "@/lib/billing/bundlePricing/server/requoteBundlePaySections";

// REGRESSION CHECK: a requote keeps every quoted section and an agreed total.

vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerWarn: vi.fn(),
  logSupabaseClientError: vi.fn(),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("@/lib/billing/bundlePricing/server/sendBundlePayMail", () => ({
  sendBundlePayMail: vi.fn(async () => ({ ok: true })),
}));

describe("requoteBundlePaySections", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("keeps all sections and the agreed total", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "new", pay_token: "tok" }],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1", "w2"], { agreed_total: 1000, monthly_total: 1000, amount_due: 1000 }),
      ],
    });
    const result = await requoteBundlePaySections({
      admin: db.client,
      registrationId: "reg",
      sectionIds: ["w1", "w2"],
      locale: "es",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.sectionIds).toEqual(["w1", "w2"]);
    expect(result.quote.agreedTotal).toBe(1000);
    expect(result.quote.amountDue).toBe(1000);
  });

  it("refuses to rewrite a captured quote", async () => {
    const db = bundleDbFixture({
      registrations: [{ id: "reg", dni: "12345678", status: "enrolled" }],
      registration_bundle_quotes: [
        bundleQuoteRow(["w1"], { captured_at: "2026-12-30T12:00:00Z" }),
      ],
    });
    await expect(
      requoteBundlePaySections({
        admin: db.client,
        registrationId: "reg",
        sectionIds: ["w1", "w2"],
        locale: "es",
      }),
    ).resolves.toEqual({ ok: false, code: "bundle_already_paid" });
  });
});
