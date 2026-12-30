/** @vitest-environment node */
import { beforeEach, describe, expect, it, vi } from "vitest";

const assertAdmin = vi.fn();
const createAdminClient = vi.fn();
const findBundleRegistration = vi.fn();
const revalidateRegistrationInbox = vi.fn();
const loadAdminBundleQuoteDetail = vi.fn();
const requoteBundleRegistration = vi.fn();
const sendBundlePayMail = vi.fn();
const settleBundleRegistration = vi.fn();
const revertBundleCapture = vi.fn();
const recordSystemAudit = vi.fn();

vi.mock("@/lib/dashboard/assertAdmin", () => ({ assertAdmin }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));
vi.mock("@/lib/billing/bundlePricing/server/findBundleRegistration", () => ({
  findBundleRegistration,
}));
vi.mock("@/lib/register/registrationIntakeActionSupport", () => ({
  revalidateRegistrationInbox,
}));
vi.mock("@/lib/logging/serverActionLog", () => ({ logServerAuthzDenied: vi.fn() }));
vi.mock("@/lib/dashboard/loadAdminBundleQuoteDetail", () => ({ loadAdminBundleQuoteDetail }));
vi.mock("@/lib/billing/bundlePricing/server/bundleQuoteStore", () => ({ requoteBundleRegistration }));
vi.mock("@/lib/billing/bundlePricing/server/sendBundlePayMail", () => ({ sendBundlePayMail }));
vi.mock("@/lib/billing/bundlePricing/server/settleBundleRegistration", () => ({
  settleBundleRegistration,
}));
vi.mock("@/lib/billing/bundlePricing/server/captureBundleRegistration", () => ({
  revertBundleCapture,
}));
vi.mock("@/lib/analytics/server/recordSystemAudit", () => ({ recordSystemAudit }));

const REG = "11111111-1111-4111-8111-111111111111";

const {
  loadAdminBundleQuoteDetailAction,
  setBundleAgreedTotalAction,
  editBundleQuoteSectionsAction,
  resendBundlePayLinkAction,
  recordBundlePaymentAction,
  confirmBundleEnrollmentAction,
  revertBundleCaptureAction,
} = await import("@/app/[locale]/dashboard/admin/registrations/bundleQuoteActions");

describe("bundleQuoteActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertAdmin.mockResolvedValue({ user: { id: "admin-1" } });
    createAdminClient.mockResolvedValue({});
    findBundleRegistration.mockResolvedValue({ kind: "bundle" });
    loadAdminBundleQuoteDetail.mockResolvedValue({ ok: true, detail: { summary: { kind: "bundle" } } });
    requoteBundleRegistration.mockResolvedValue({
      ok: true,
      quote: { amountDue: 80000 },
      changed: true,
    });
    sendBundlePayMail.mockResolvedValue({ ok: true });
    settleBundleRegistration.mockResolvedValue({ ok: true });
    revertBundleCapture.mockResolvedValue({ ok: true });
    recordSystemAudit.mockResolvedValue({ ok: true });
  });

  // REGRESSION CHECK: A non-admin caller must not load or change a bundle quote.
  it("refuses a non-admin caller", async () => {
    assertAdmin.mockRejectedValue(new Error("no"));
    expect(await loadAdminBundleQuoteDetailAction({ locale: "en", registrationId: REG })).toEqual({
      ok: false,
      code: "bundle_forbidden",
    });
  });

  it("loads the quote detail for an admin", async () => {
    const result = await loadAdminBundleQuoteDetailAction({ locale: "en", registrationId: REG });
    expect(result.ok).toBe(true);
    expect(loadAdminBundleQuoteDetail).toHaveBeenCalled();
  });

  it("saves an agreed total, audits, and emails the pay link", async () => {
    const result = await setBundleAgreedTotalAction({
      locale: "en",
      registrationId: REG,
      agreedTotal: 80000,
    });
    expect(result).toEqual({ ok: true });
    expect(requoteBundleRegistration).toHaveBeenCalledWith({}, REG, {
      agreedTotal: 80000,
      agreedBy: "admin-1",
    });
    expect(recordSystemAudit).toHaveBeenCalled();
    expect(sendBundlePayMail).toHaveBeenCalled();
    expect(revalidateRegistrationInbox).toHaveBeenCalledWith("en");
  });

  it("skips the pay mail when the agreed total leaves nothing due", async () => {
    requoteBundleRegistration.mockResolvedValue({
      ok: true,
      quote: { amountDue: 0 },
      changed: true,
    });
    const result = await setBundleAgreedTotalAction({
      locale: "en",
      registrationId: REG,
      agreedTotal: 1,
    });
    expect(result).toEqual({ ok: true });
    expect(sendBundlePayMail).not.toHaveBeenCalled();
  });

  it("edits the section set", async () => {
    const result = await editBundleQuoteSectionsAction({
      locale: "en",
      registrationId: REG,
      sectionIds: [REG],
    });
    expect(result).toEqual({ ok: true });
    expect(requoteBundleRegistration).toHaveBeenCalled();
  });

  it("resends the pay link", async () => {
    expect(await resendBundlePayLinkAction({ locale: "en", registrationId: REG })).toEqual({
      ok: true,
    });
    expect(sendBundlePayMail).toHaveBeenCalled();
  });

  it("records a payment with method and date", async () => {
    const result = await recordBundlePaymentAction({
      locale: "en",
      registrationId: REG,
      method: "cash",
      paidOn: "2026-12-30",
    });
    expect(result).toEqual({ ok: true });
    expect(settleBundleRegistration).toHaveBeenCalledWith(
      expect.objectContaining({ payment: { method: "cash", paidOn: "2026-12-30" } }),
    );
  });

  it("confirms enrollment without a payment", async () => {
    expect(await confirmBundleEnrollmentAction({ locale: "en", registrationId: REG })).toEqual({
      ok: true,
    });
    expect(settleBundleRegistration).toHaveBeenCalledWith(
      expect.objectContaining({ registrationId: REG, actorId: "admin-1" }),
    );
  });

  it("reverts a capture", async () => {
    expect(await revertBundleCaptureAction({ locale: "en", registrationId: REG })).toEqual({
      ok: true,
    });
    expect(revertBundleCapture).toHaveBeenCalledWith({}, REG, "admin-1");
    expect(recordSystemAudit).toHaveBeenCalled();
  });

  it("rejects a bad registration id", async () => {
    expect(await confirmBundleEnrollmentAction({ locale: "en", registrationId: "nope" })).toEqual({
      ok: false,
      code: "bundle_request_invalid",
    });
  });

  it("revalidates when the total is saved but the email fails", async () => {
    sendBundlePayMail.mockResolvedValue({ ok: false, code: "bundle_mail_failed" });
    const result = await setBundleAgreedTotalAction({
      locale: "en", registrationId: REG, agreedTotal: 0, sectionIds: [REG],
    });
    expect(result).toEqual({ ok: false, code: "bundle_mail_failed" });
    expect(requoteBundleRegistration).toHaveBeenCalledWith({}, REG, {
      sectionIds: [REG], agreedTotal: 0, agreedBy: "admin-1",
    });
    expect(revalidateRegistrationInbox).toHaveBeenCalledWith("en");
  });

  it("names an empty selection", async () => {
    expect(await editBundleQuoteSectionsAction({ locale: "en", registrationId: REG, sectionIds: [] })).toEqual({
      ok: false, code: "bundle_no_sections",
    });
  });
});
