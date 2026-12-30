import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminRegistrationPwaCard } from "@/components/pwa/molecules/AdminRegistrationPwaCard";
import { dictEn } from "@/test/dictEn";
import type { AdminRegistrationRow } from "@/types/adminRegistration";

vi.mock("@/hooks/useAdminRegistrationBundleQuote", () => ({
  useAdminRegistrationBundleQuote: () => ({
    detail: null,
    errorCode: null,
    busy: false,
    agreedTotal: "",
    setAgreedTotal: vi.fn(),
    sectionIds: [],
    setSectionIds: vi.fn(),
    method: "cash",
    setMethod: vi.fn(),
    paidOn: "2026-12-30",
    setPaidOn: vi.fn(),
    saveAgreedTotal: vi.fn(),
    saveSections: vi.fn(),
    resendPayLink: vi.fn(),
    recordPayment: vi.fn(),
    confirmEnrollment: vi.fn(),
    revertCapture: vi.fn(),
  }),
}));

const labels = dictEn.admin.registrations;

const row: AdminRegistrationRow = {
  id: "reg-1",
  first_name: "Ana",
  last_name: "Pérez",
  dni: "123",
  email: "ana@x.co",
  phone: "+56911112222",
  birth_date: null,
  level_interest: "A1",
  status: "new",
  created_at: "2026-01-01T00:00:00.000Z",
  tutor_name: null,
  tutor_dni: null,
  tutor_email: null,
  tutor_phone: null,
  tutor_relationship: null,
  preferred_section_id: null,
  additionalSectionIds: [],
  existingStudentId: null,
  contacted_at: null,
  contacted_by: null,
  sourceSectionLinkId: null,
};

function installDialog() {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.show = function show() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
}

describe("AdminRegistrationPwaCard", () => {
  beforeEach(() => {
    installDialog();
  });

  it("keeps WhatsApp inside actions", async () => {
    const user = userEvent.setup();
    render(
      <AdminRegistrationPwaCard
        locale="es"
        r={row}
        busy={false}
        labels={labels}
        statusLabel={(status) => status}
        contact={{
          isMinor: false,
          student: { label: "Ana", phoneDisplay: "+56911112222", whatsAppDigits: "56911112222" },
          tutor: null,
        }}
        instituteName="Test Institute"
        onAccept={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onMarkContacted={() => {}}
        onRevertToNew={() => {}}
        onStartEnrollmentFee={() => {}}
        onStartJoinCharge={() => {}}
      />,
    );

    expect(screen.getAllByText("Pérez Ana").length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: labels.whatsappCta })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: labels.moreActionsAria.replace("{{name}}", "Pérez Ana") }));
    expect(screen.getByRole("link", { name: labels.whatsappCta })).toHaveAttribute(
      "href",
      "https://wa.me/56911112222",
    );
    expect(screen.getByRole("button", { name: labels.markContacted })).toBeInTheDocument();
    expect(screen.queryByText(labels.joinBilling.legend)).not.toBeInTheDocument();
  });

  it("moves edit into the more-actions sheet", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <AdminRegistrationPwaCard
        locale="es"
        r={row}
        busy={false}
        labels={labels}
        statusLabel={(status) => status}
        contact={{ isMinor: false, student: null, tutor: null }}
        instituteName="Test Institute"
        onAccept={() => {}}
        onEdit={onEdit}
        onDelete={() => {}}
        onMarkContacted={() => {}}
        onRevertToNew={() => {}}
        onStartEnrollmentFee={() => {}}
        onStartJoinCharge={() => {}}
      />,
    );

    expect(screen.queryByRole("link", { name: labels.whatsappCta })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: labels.moreActionsAria.replace("{{name}}", "Pérez Ana") }));
    await user.click(screen.getByRole("button", { name: labels.editTitle }));
    expect(onEdit).toHaveBeenCalledWith(row);
  });

  it("shows a cash report as a chip", () => {
    render(
      <AdminRegistrationPwaCard
        locale="es"
        r={{ ...row, enrollmentFeeFamilyClaim: "cash" }}
        busy={false}
        labels={labels}
        statusLabel={(status) => status}
        contact={{ isMinor: false, student: null, tutor: null }}
        instituteName="Test Institute"
        onAccept={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onMarkContacted={() => {}}
        onRevertToNew={() => {}}
        onStartEnrollmentFee={() => {}}
        onStartJoinCharge={() => {}}
      />,
    );
    expect(screen.getByText(labels.intake.cashClaimed)).toHaveClass("rounded-full");
  });

  // REGRESSION CHECK: A bundle card shows the monthly total or the review state.
  it("shows the bundle total or the review state", () => {
    const copy = dictEn.bundlePricing;
    const { rerender } = render(
      <AdminRegistrationPwaCard
        locale="en"
        r={{
          ...row,
          bundleSummary: {
            kind: "bundle",
            status: "priced",
            monthlyTotal: 80000,
            amountDue: 80000,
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
        }}
        busy={false}
        labels={labels}
        statusLabel={(status) => status}
        contact={{ isMinor: false, student: null, tutor: null }}
        instituteName="Test Institute"
        onAccept={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onMarkContacted={() => {}}
        onRevertToNew={() => {}}
        onStartEnrollmentFee={() => {}}
        onStartJoinCharge={() => {}}
        bundlePricing={copy}
      />,
    );
    expect(screen.getByText(/Monthly total/)).toHaveTextContent("80,000");
    rerender(
      <AdminRegistrationPwaCard
        locale="en"
        r={{
          ...row,
          bundleSummary: {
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
        }}
        busy={false}
        labels={labels}
        statusLabel={(status) => status}
        contact={{ isMinor: false, student: null, tutor: null }}
        instituteName="Test Institute"
        onAccept={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
        onMarkContacted={() => {}}
        onRevertToNew={() => {}}
        onStartEnrollmentFee={() => {}}
        onStartJoinCharge={() => {}}
        bundlePricing={copy}
      />,
    );
    expect(screen.getByText(copy.funnel.cardReview)).toBeInTheDocument();
  });
});
