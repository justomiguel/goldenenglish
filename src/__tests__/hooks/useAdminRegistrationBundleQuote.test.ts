import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const load = vi.fn();
const saveTotal = vi.fn();
const saveSections = vi.fn();
const resend = vi.fn();
const record = vi.fn();
const confirm = vi.fn();
const revert = vi.fn();
const reject = vi.fn();

vi.mock("@/app/[locale]/dashboard/admin/registrations/registrationIntakeActions", () => ({
  rejectRegistrationReceiptAction: (...args: unknown[]) => reject(...args),
}));

vi.mock("@/app/[locale]/dashboard/admin/registrations/bundleQuoteActions", () => ({
  loadAdminBundleQuoteDetailAction: (...args: unknown[]) => load(...args),
  setBundleAgreedTotalAction: (...args: unknown[]) => saveTotal(...args),
  editBundleQuoteSectionsAction: (...args: unknown[]) => saveSections(...args),
  resendBundlePayLinkAction: (...args: unknown[]) => resend(...args),
  recordBundlePaymentAction: (...args: unknown[]) => record(...args),
  confirmBundleEnrollmentAction: (...args: unknown[]) => confirm(...args),
  revertBundleCaptureAction: (...args: unknown[]) => revert(...args),
}));

const { useAdminRegistrationBundleQuote } = await import(
  "@/hooks/useAdminRegistrationBundleQuote"
);

const detail = {
  summary: {
    kind: "bundle",
    status: "needs_review",
    monthlyTotal: 0,
    amountDue: 0,
    currency: "CLP",
    reasons: [],
    notes: null,
    sectionIds: ["s1"],
    lines: [],
    agreedTotal: null,
    capturedAt: null,
    year: 2027,
    month: 1,
  },
  sections: [{ id: "s1", name: "Taller" }],
  feeCaptured: false,
  registrationStatus: "new",
};

describe("useAdminRegistrationBundleQuote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    load.mockResolvedValue({ ok: true, detail });
    saveTotal.mockResolvedValue({ ok: true });
    saveSections.mockResolvedValue({ ok: true });
    resend.mockResolvedValue({ ok: true });
    record.mockResolvedValue({ ok: true });
    confirm.mockResolvedValue({ ok: true });
    revert.mockResolvedValue({ ok: true });
  });

  // REGRESSION CHECK: A successful quote mutation must refresh the inbox.
  it("loads the quote and refreshes after an agreed total save", async () => {
    const { result } = renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: true }),
    );
    await waitFor(() => expect(result.current.detail?.summary.sectionIds).toEqual(["s1"]));
    await act(async () => {
      result.current.setAgreedTotal("80000");
    });
    await act(async () => {
      await result.current.saveAgreedTotal();
    });
    expect(saveTotal).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the failure code when load fails", async () => {
    load.mockResolvedValue({ ok: false, code: "bundle_quote_unavailable" });
    const { result } = renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: true }),
    );
    await waitFor(() => expect(result.current.errorCode).toBe("bundle_quote_unavailable"));
  });

  it("does not load when the block is disabled", async () => {
    renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: false }),
    );
    expect(load).not.toHaveBeenCalled();
  });

  it("runs the remaining quote actions and keeps a mutation failure code", async () => {
    const { result } = renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: true }),
    );
    await waitFor(() => expect(result.current.detail).not.toBeNull());
    await act(async () => {
      await result.current.saveSections();
      await result.current.resendPayLink();
      await result.current.recordPayment();
      await result.current.confirmEnrollment();
      await result.current.revertCapture();
    });
    expect(saveSections).toHaveBeenCalled();
    expect(resend).toHaveBeenCalled();
    expect(record).toHaveBeenCalled();
    expect(confirm).toHaveBeenCalled();
    expect(revert).toHaveBeenCalled();
    saveTotal.mockResolvedValue({ ok: false, code: "bundle_already_paid" });
    act(() => result.current.setAgreedTotal("100"));
    await act(async () => {
      await result.current.saveAgreedTotal();
    });
    expect(result.current.errorCode).toBe("bundle_already_paid");
  });

  async function loaded() {
    const view = renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: true }),
    );
    await waitFor(() => expect(view.result.current.detail).not.toBeNull());
    return view.result;
  }

  it("rejects an empty total and reports a thrown action", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await loaded();
    expect(result.current.agreedTotal).toBe("");
    await act(async () => result.current.saveAgreedTotal());
    expect(result.current.errorCode).toBe("bundle_amount_invalid");
    expect(saveTotal).not.toHaveBeenCalled();
    resend.mockRejectedValue(new Error("offline"));
    await act(async () => result.current.resendPayLink());
    expect(result.current.errorCode).toBe("bundle_save_failed");
    expect(result.current.busy).toBe(false);
    await act(async () => result.current.confirmEnrollment());
    expect(result.current.done).toBe("confirm");
  });

  it("recovers from a thrown load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    load.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() =>
      useAdminRegistrationBundleQuote({ locale: "en", registrationId: "reg-1", enabled: true }),
    );
    await waitFor(() => expect(result.current.errorCode).toBe("bundle_quote_unavailable"));
    await act(async () => result.current.retry());
    expect(result.current.detail).not.toBeNull();
  });

  it("sends the selection with the total of an unquoted lead", async () => {
    load.mockResolvedValue({ ok: true, detail: { ...detail, summary: { ...detail.summary, status: "unquoted" } } });
    const result = await loaded();
    act(() => {
      result.current.toggleSection("s2");
      result.current.toggleSection("s1");
      result.current.setAgreedTotal("500");
    });
    await act(async () => result.current.saveAgreedTotal());
    expect(saveTotal).toHaveBeenCalledWith(expect.objectContaining({ agreedTotal: 500, sectionIds: ["s2"] }));
  });

  it("handles a pending receipt", async () => {
    const summary = { ...detail.summary, status: "priced", monthlyTotal: 300, lines: [{ sectionId: "s9" }] };
    load.mockResolvedValue({ ok: true, detail: { ...detail, summary, receiptPending: true } });
    const result = await loaded();
    expect(result.current.agreedTotal).toBe("300");
    expect(result.current.sectionIds).toEqual(["s9"]);
    expect(result.current.method).toBe("transfer");
    await act(async () => result.current.approveReceipt());
    expect(record).toHaveBeenCalledWith(expect.objectContaining({ method: "transfer" }));
    reject.mockResolvedValueOnce({ ok: false, code: "save_failed" });
    await act(async () => result.current.rejectReceipt());
    expect(result.current.errorCode).toBe("bundle_save_failed");
    reject.mockResolvedValueOnce({ ok: false, code: "odd" });
    await act(async () => result.current.rejectReceipt());
    expect(result.current.errorCode).toBe("odd");
    reject.mockResolvedValueOnce({ ok: true });
    await act(async () => result.current.rejectReceipt());
    expect(result.current.done).toBe("reject");
  });
});
