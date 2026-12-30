/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Buffer } from "node:buffer";
import { buildBundleQuote } from "@/lib/billing/bundlePricing/buildBundleQuote";
import { buildBundleSnapshot } from "@/lib/billing/bundlePricing/bundleRows";
import { bundleDbFixture, bundleQuoteRow } from "@/__tests__/helpers/bundleDbFixture";
import { bundlePlanFixture } from "@/__tests__/helpers/bundlePlanFixture";

// REGRESSION CHECK: Mercado Pago and Flow charge the authoritative bundle amountDue.

const mocks = vi.hoisted(() => ({
  loadMercadoPagoCredentialsPlain: vi.fn(),
  mercadoPagoCreatePreference: vi.fn(),
  loadFlowChileCredentialsPlain: vi.fn(),
  flowChileApiBase: vi.fn(() => "https://flow.test/api"),
  flowCreatePaymentOrder: vi.fn(),
  getRequestPublicSiteUrl: vi.fn(async () => new URL("https://pay.test")),
}));

vi.mock("@/lib/payment-gateways/mercadopago/loadMercadoPagoCredentialsPlain", () => ({
  loadMercadoPagoCredentialsPlain: mocks.loadMercadoPagoCredentialsPlain,
}));
vi.mock("@/lib/payment-gateways/mercadopago/mercadoPagoCreatePreference", () => ({
  mercadoPagoCreatePreference: mocks.mercadoPagoCreatePreference,
}));
vi.mock("@/lib/payment-gateways/flow/loadFlowChileCredentialsPlain", () => ({
  loadFlowChileCredentialsPlain: mocks.loadFlowChileCredentialsPlain,
  flowChileApiBase: mocks.flowChileApiBase,
}));
vi.mock("@/lib/payment-gateways/flow/flowCreatePaymentOrder", () => ({
  flowCreatePaymentOrder: mocks.flowCreatePaymentOrder,
}));
vi.mock("@/lib/site/requestPublicUrl", () => ({
  getRequestPublicSiteUrl: mocks.getRequestPublicSiteUrl,
  absoluteUrlForRequest: vi.fn(async () => null),
}));
vi.mock("@/lib/logging/serverActionLog", () => ({
  logServerActionInvariantViolation: vi.fn(),
  logSupabaseClientError: vi.fn(),
  logServerWarn: vi.fn(),
  logServerInfo: vi.fn(),
}));
vi.mock("@/lib/register/resolveExistingStudentByDni", () => ({
  resolveExistingStudentByDni: async () => ({ kind: "none" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/email/registrationIntakeEmails", () => ({
  sendRegistrationAdminEmails: vi.fn(async () => undefined),
}));
vi.mock("@/lib/email/templates/sendBrandedEmail", () => ({
  sendBrandedEmail: vi.fn(async () => ({ ok: true })),
}));

import { startRegistrationEnrollmentGatewayCore } from "@/lib/register/startRegistrationEnrollmentGatewayCore";
import { claimRegistrationEnrollmentCashCore } from "@/lib/register/claimRegistrationEnrollmentCashCore";
import { checkoutChargeFromPrepared } from "@/lib/register/prepareBundleCheckout";

function priced() {
  const result = buildBundleQuote({
    plan: bundlePlanFixture(),
    sectionIds: ["w1"],
    today: "2026-12-30",
  });
  if (!result.ok) throw new Error(result.code);
  return result.quote;
}

function seed(over: Record<string, unknown> = {}) {
  const quote = priced();
  const snapshot = buildBundleSnapshot(quote, "2026-12-30T15:00:00Z");
  const db = bundleDbFixture({
    registrations: [
      {
        id: "reg",
        dni: "12345678",
        status: "new",
        intake_state: "awaiting_fee",
        fee_captured: false,
        pay_token: "tok",
        preferred_section_id: "w1",
        additional_section_ids: [],
        email: "ana@example.com",
        birth_date: "1990-06-15",
        tutor_email: null,
        first_name: "Ana",
        last_name: "Perez",
        tutor_name: null,
        fee_snapshot: snapshot,
        ...over,
      },
    ],
    registration_bundle_quotes: [bundleQuoteRow(["w1"])],
    site_settings: [{ key: "billing_currency", value: "CLP" }],
  });
  db.rpc.registration_public_section_has_open_seat = () => ({ data: true });
  db.rpc.payment_flow_reserve_commerce_ref_enrollment = () => ({ data: "MAT-2026-00000001" });
  return { db, quote };
}

describe("bundle checkout cores", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-30T15:00:00Z"));
    vi.clearAllMocks();
    mocks.loadMercadoPagoCredentialsPlain.mockResolvedValue({
      enabled: true,
      accessToken: "tok",
      environment: "sandbox",
    });
    mocks.mercadoPagoCreatePreference.mockResolvedValue({
      ok: true,
      preferenceId: "pref-1",
      redirectUrl: "https://mp.test/checkout",
    });
    mocks.loadFlowChileCredentialsPlain.mockResolvedValue({
      enabled: true,
      apiKey: "key",
      secretKey: "secret",
    });
    mocks.flowCreatePaymentOrder.mockResolvedValue({
      ok: true,
      url: "https://flow.test/pay",
      token: "tok",
    });
  });
  afterEach(() => vi.useRealTimers());

  it("charges amountDue on Mercado Pago and Flow", async () => {
    const { db, quote } = seed();
    const mp = await startRegistrationEnrollmentGatewayCore({
      admin: db.client,
      encryptionKey32: Buffer.alloc(32),
      payToken: "tok",
      method: "mercadopago",
      locale: "es",
    });
    expect(mp.ok).toBe(true);
    expect(mocks.mercadoPagoCreatePreference).toHaveBeenCalledWith(
      expect.objectContaining({ unitPrice: Math.round(quote.amountDue) }),
    );

    const flow = await startRegistrationEnrollmentGatewayCore({
      admin: db.client,
      encryptionKey32: Buffer.alloc(32),
      payToken: "tok",
      method: "flow",
      locale: "es",
    });
    expect(flow.ok).toBe(true);
    expect(mocks.flowCreatePaymentOrder).toHaveBeenCalledWith(
      expect.objectContaining({ amount: Math.round(quote.amountDue) }),
    );
  });

  it("returns bundle_quote_changed before a cash claim", async () => {
    const { db } = seed();
    db.tables.registration_bundle_quotes[0].amount_due = 1;
    db.tables.registration_bundle_quotes[0].monthly_total = 1;
    const result = await claimRegistrationEnrollmentCashCore({
      admin: db.client,
      payToken: "tok",
      locale: "es",
      sectionLabel: "W1",
    });
    expect(result).toEqual({ ok: false, code: "bundle_quote_changed" });
  });

  it("uses the legacy snapshot when the lead has no bundle marker", () => {
    const lead = {
      snapshotTotal: 80,
      snapshotCurrency: "CLP",
      preferredSectionId: "sec-1",
      additionalSectionIds: [] as string[],
    };
    expect(
      checkoutChargeFromPrepared(lead as never, { ok: true, kind: "legacy" }),
    ).toEqual({ amount: 80, currency: "CLP", sectionIds: ["sec-1"] });
  });
});
