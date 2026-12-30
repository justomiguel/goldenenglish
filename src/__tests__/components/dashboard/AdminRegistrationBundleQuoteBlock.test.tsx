import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { dictEn } from "@/test/dictEn";

const quote = {
  detail: {
    summary: {
      kind: "bundle" as const,
      status: "needs_review" as const,
      monthlyTotal: 0,
      amountDue: 0,
      currency: "CLP",
      reasons: ["discount_requested"] as const,
      notes: "Need a sibling rate",
      sectionIds: ["s1"],
      lines: [{ sectionId: "s1", sectionName: "Taller", amount: 0, state: "needs_review" as const }],
      agreedTotal: null,
      capturedAt: null,
      year: 2027,
      month: 1,
    },
    sections: [
      { id: "s1", name: "Taller" },
      { id: "s2", name: "Coro" },
    ],
    feeCaptured: false,
    registrationStatus: "contacted",
    receiptPending: false,
    cashClaimed: false,
  },
  errorCode: null as string | null,
  done: null as string | null,
  rejectNote: "Blurry",
  setRejectNote: vi.fn(),
  retry: vi.fn(),
  approveReceipt: vi.fn(),
  rejectReceipt: vi.fn(),
  busy: false,
  agreedTotal: "0",
  setAgreedTotal: vi.fn(),
  sectionIds: ["s1"],
  toggleSection: vi.fn(),
  method: "cash" as const,
  setMethod: vi.fn(),
  paidOn: "2026-12-30",
  setPaidOn: vi.fn(),
  saveAgreedTotal: vi.fn(),
  saveSections: vi.fn(),
  resendPayLink: vi.fn(),
  recordPayment: vi.fn(),
  confirmEnrollment: vi.fn(),
  revertCapture: vi.fn(),
};

vi.mock("@/hooks/useAdminRegistrationBundleQuote", () => ({
  useAdminRegistrationBundleQuote: () => quote,
}));

const { AdminRegistrationBundleQuoteBlock } = await import(
  "@/components/dashboard/AdminRegistrationBundleQuoteBlock"
);

const copy = dictEn.bundlePricing;
const loadedDetail = quote.detail;

describe("AdminRegistrationBundleQuoteBlock", () => {
  beforeEach(() => {
    quote.errorCode = null;
    quote.done = null;
    loadedDetail.registrationStatus = "contacted";
    loadedDetail.receiptPending = false;
    loadedDetail.cashClaimed = false;
    quote.detail = loadedDetail;
    quote.detail.summary.status = "needs_review";
    quote.detail.summary.amountDue = 0;
    quote.detail.feeCaptured = false;
    quote.detail.summary.capturedAt = null;
    vi.clearAllMocks();
  });

  // REGRESSION CHECK: A needs_review quote must show reasons, notes, and the agreed total editor.
  it("shows review facts and saves an agreed total", async () => {
    const user = userEvent.setup();
    render(
      <AdminRegistrationBundleQuoteBlock
        locale="en"
        registrationId="reg-1"
        copy={copy}
        disabled={false}
      />,
    );
    expect(screen.getByText(copy.funnel.title)).toBeInTheDocument();
    expect(screen.getByText(copy.funnel.statusReview)).toBeInTheDocument();
    expect(screen.getByText(copy.shared.reasons.discount_requested)).toBeInTheDocument();
    expect(screen.getByText("Need a sibling rate")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: copy.funnel.saveAgreedTotal }));
    expect(quote.saveAgreedTotal).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: copy.funnel.recordPayment })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.funnel.confirmEnrollment })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.funnel.finishEnrollment })).not.toBeInTheDocument();
  });

  it("shows payment actions on a priced unpaid quote", async () => {
    quote.detail.summary.status = "priced";
    quote.detail.summary.amountDue = 80000;
    const user = userEvent.setup();
    render(
      <AdminRegistrationBundleQuoteBlock
        locale="en"
        registrationId="reg-1"
        copy={copy}
        disabled={false}
      />,
    );
    expect(screen.getByText(copy.funnel.editTotal)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: copy.funnel.resendPayLink }));
    await user.click(screen.getByRole("button", { name: copy.funnel.recordPayment }));
    expect(quote.resendPayLink).toHaveBeenCalled();
    expect(quote.recordPayment).toHaveBeenCalled();
  });

  it("shows the failure sentence and the code", () => {
    quote.errorCode = "bundle_quote_unavailable";
    quote.detail = null as unknown as typeof quote.detail;
    render(
      <AdminRegistrationBundleQuoteBlock
        locale="en"
        registrationId="reg-1"
        copy={copy}
        disabled={false}
      />,
    );
    expect(screen.getByText(/bundle_quote_unavailable/)).toBeInTheDocument();
    screen.getByRole("button", { name: copy.funnel.retry }).click();
    expect(quote.retry).toHaveBeenCalled();
  });

  it("offers finish and revert after a capture", async () => {
    quote.detail.feeCaptured = true;
    quote.detail.summary.capturedAt = "2026-12-30T00:00:00.000Z";
    const user = userEvent.setup();
    render(
      <AdminRegistrationBundleQuoteBlock
        locale="en"
        registrationId="reg-1"
        copy={copy}
        disabled={false}
      />,
    );
    expect(screen.queryByRole("button", { name: copy.funnel.saveAgreedTotal })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: copy.funnel.finishEnrollment }));
    expect(quote.confirmEnrollment).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: copy.funnel.revert }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: copy.funnel.revert }));
    expect(quote.revertCapture).toHaveBeenCalled();
  });

  it("offers only the revert action on an enrolled lead", () => {
    quote.detail.feeCaptured = true;
    quote.detail.registrationStatus = "enrolled";
    quote.done = "payment";
    render(<AdminRegistrationBundleQuoteBlock locale="en" registrationId="reg-1" copy={copy} disabled={false} />);
    expect(screen.getByText(copy.funnel.statusEnrolled)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(copy.funnel.done.payment);
    expect(screen.queryByRole("button", { name: copy.funnel.finishEnrollment })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.funnel.revert })).toBeInTheDocument();
  });

  it("lets staff approve or reject a pending receipt", async () => {
    quote.detail.summary.status = "priced";
    quote.detail.summary.amountDue = 80000;
    quote.detail.receiptPending = true;
    quote.detail.cashClaimed = true;
    const user = userEvent.setup();
    render(<AdminRegistrationBundleQuoteBlock locale="en" registrationId="reg-1" copy={copy} disabled={false} />);
    expect(screen.getByText(copy.funnel.cashClaimed)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: copy.funnel.approveReceipt }));
    await user.click(screen.getByRole("button", { name: copy.funnel.rejectReceipt }));
    expect(quote.approveReceipt).toHaveBeenCalled();
    expect(quote.rejectReceipt).toHaveBeenCalled();
  });

  it("opens the class editor with names on an unquoted lead", async () => {
    quote.detail = {
      ...loadedDetail,
      summary: { ...loadedDetail.summary, status: "unquoted", lines: [] },
    } as unknown as typeof quote.detail;
    const user = userEvent.setup();
    render(<AdminRegistrationBundleQuoteBlock locale="en" registrationId="reg-1" copy={copy} disabled={false} />);
    expect(screen.queryByText("s1")).not.toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: copy.funnel.selectSection.replace("{name}", "Coro") }));
    expect(quote.toggleSection).toHaveBeenCalledWith("s2");
  });
});
